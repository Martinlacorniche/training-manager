// ─────────────────────────────────────────────────────────────────────────
// Home-trainer : le moteur de séance, sans Bluetooth ni écran. On lui donne
// les mesures (mesurer) et l'heure (tic, ~4 fois par seconde) ; il tient le
// chrono, choisit l'étape, calcule la consigne à envoyer au home-trainer et
// enregistre une mesure par seconde pour le fichier .fit.
//
// Sécurités, choisies avec Martin le 30/10/2026 :
//   - cadence qui s'effondre en ERG (< 25 tr/min pendant 3 s, Martin 01-02/11 :
//     un délai, pour qu'un capteur qui saute ou un lacet à resserrer ne coupe
//     rien) : l'ERG est coupé (résistance minimale) jusqu'à ce que la cadence
//     repasse 40, pour ne pas rester planté sous le frein (la « spirale de la
//     mort » de l'ERG) ;
//   - arrêt de pédalage 3 s : pause automatique, reprise dès qu'on repédale ;
//   - sprint (> 150 % FTP sur 30 s ou moins) : résistance plutôt qu'ERG,
//     l'ERG ne suit pas un sprint ;
//   - cible cardio : les watts montent ou descendent doucement (±5 W toutes
//     les 15 s) pour rester dans la plage ;
//   - étape « 0 W » (l'arrêt du check-up vélo, 02/11/2026) : on ne pédale
//     pas, le chrono tourne quand même (pas de pause automatique) ;
//   - rampe (calibrage vélo, 02/11/2026) : quand on ne suit plus (cadence
//     sous 40 pendant 5 s, ou watts sous 85 % de la cible pendant 10 s), ou
//     sur ⏭, on passe directement au retour au calme (la dernière étape).
// Copie de App-Coach/lib/ht/moteur.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────

import { moyenne, pousser, type Mesure } from "./lissage";
import { aplatir, resoudreCoeur, type Bloc, type Etape, wattsCibles, LIBRE_PCT } from "./seance";
import { altitudeA, PAS_COL, penteA, type Col } from "./cols";
import { Reserve, type Troncon } from "./reserve";

/** Pignons virtuels des cols : 24 rapports de 0,75 à 5,49 (ceux du Zwift Ride), du plus souple au plus dur. */
export const PIGNONS = Array.from({ length: 24 }, (_, i) => Math.round(0.75 * (5.49 / 0.75) ** (i / 23) * 100) / 100);
/** Le pignon neutre : le rapport du vélo réel supposé (environ 2,4, un 34 × 14), où la pente part telle quelle. */
export const PIGNON_NEUTRE = PIGNONS.reduce((m, g, i) => (Math.abs(g - 2.4) < Math.abs(PIGNONS[m] - 2.4) ? i : m), 0);
const CRR = 0.004;

export type Consigne = { type: "erg"; w: number } | { type: "pente"; pct: number };
// c = watts visés ; x = position dans le dessin de la séance (s), pour y tracer les vrais watts
export type Point = { ts: number; w: number | null; cad: number | null; bpm: number | null; kmh: number; m: number; c: number | null; x: number };
export type Moyennes = { w: number | null; bpm: number | null; cad: number | null; s: number };

/** Le profil du cycliste, tiré de ce que l'app sait déjà (30/10/2026). */
export type Profil = { zonesFc?: number[] | null; fcMax?: number | null; ftp: number; poids?: number | null; cp?: number | null; wPrime?: number | null; baisseDepart?: number | null; adapte?: boolean; col?: Col | null; rampe?: boolean };
export type Tour = { debut: number; fin: number; etape: number };   // indices dans `points`

export type Etat = {
  i: number; etape: Etape | null; suivante: Etape | null;
  tEtape: number; resteEtape: number | null; tTotal: number; dureeTotale: number;
  cible: number | null; consigne: Consigne;
  watts: number | null; cadence: number | null; bpm: number | null;
  pause: "non" | "manuelle" | "auto"; fini: boolean; erg: boolean; ajust: number; pente: number;
  alerte: string | null; attendLap: boolean;
  reserve: number | null;   // part de la réserve au-dessus de la puissance critique (0 à 1), si connue
  butReserve: 20 | 70 | null; // « à ta réserve » : jusqu'où va l'étape en cours (%)
  w3s: number | null;       // puissance lissée sur 3 s : celle qu'on affiche (le home-trainer)
  wCapteur3s: number | null; // capteur de puissance, lissé sur 3 s, affiché à côté (null sans capteur)
  cad4s: number | null;     // cadence lissée sur 3 s : celle qu'on affiche
  tour: Moyennes;           // le tour (l'étape) en cours
  tourPrec: Moyennes | null;
  seance: { w: number | null; kj: number; km: number };
  col: { d: number; total: number; pente: number; alt: number; kmh: number; pignon: number; pignons: number; virtuels: boolean } | null;   // « Les grands cols »
};

const PAS = 1000;

// La réserve (fatigue, recharge, vidages) : lib/ht/reserve.ts, la même règle pour le home-trainer, le compteur et le serveur.
export { fatigueReserve, poidsTravail } from "./reserve";

/** Une séance en tronçons de watts (les rampes par morceaux de 30 s), pour prévoir la réserve. */
export function troncons(etapes: Etape[], ftp: number): Troncon[] {
  return etapes.flatMap((e) => {
    if (!e.rampe) return [{ s: e.s, w: wattsCibles(e, 0, ftp) }];
    const n = Math.max(1, Math.ceil(e.s / 30));
    return Array.from({ length: n }, (_, k) => ({ s: Math.round(e.s / n), w: wattsCibles(e, ((k + 0.5) * e.s) / n, ftp) }));
  });
}

/** La fatigue des jours d'avant (21/12/2026), choix de Martin : elle suit l'INDICE DE CHARGE
 *  (ressenti × heures, tous sports, salle comprise), glissant, sans remise à zéro le lundi.
 *  Charge récente (moyenne lissée sur 3 jours) comparée à l'habitude (28 jours) : chaque « 1× »
 *  au-dessus de l'habitude retire 12 % à la réserve, au plus 25 % (plus à la puissance critique
 *  depuis le 22/12/2026 : trop sévère après du vélo facile et de la salle).
 *  Calé sur le MyWhoosh Championships de Martin (7 étapes, 07-14/07/2026 : meilleur 15 min
 *  295 → 274 → 277 → 240 → 235 → repos → 261 → 263 W), écart moyen ~3 points. Un seul
 *  cycliste, 6 points : à recaler avec d'autres courses.
 *  jours : charge de chaque jour (date AAAA-MM-JJ) ; on lit l'état du matin d'aujourd'hui. */
export function baisseDepart(jours: { date: string; charge: number }[], aujourdhui: string): number {
  const parJour = new Map<string, number>();
  for (const j of jours) if (j.date < aujourdhui && j.charge > 0) parJour.set(j.date, (parJour.get(j.date) ?? 0) + j.charge);
  if (!parJour.size) return 0;
  const premier = [...parJour.keys()].sort()[0];
  const ka = 1 - Math.exp(-1 / 3), kc = 1 - Math.exp(-1 / 28);
  const d = new Date(premier + "T12:00:00Z"), fin = new Date(aujourdhui + "T12:00:00Z");
  // Départ sur la moyenne des 4 premières semaines (sinon l'habitude part de zéro et traîne)
  let somme = 0;
  for (let k = 0; k < 28; k++) { const x = new Date(d); x.setUTCDate(x.getUTCDate() + k); if (x < fin) somme += parJour.get(x.toISOString().slice(0, 10)) ?? 0; }
  let a = somme / 28, c = somme / 28, n = 0;
  while (d < fin) {
    const l = parJour.get(d.toISOString().slice(0, 10)) ?? 0;
    a += (l - a) * ka; c += (l - c) * kc; n++;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  if (n < 21 || c <= 0) return 0;   // pas assez d'historique pour connaître l'habitude
  return Math.min(0.25, 0.12 * Math.max(0, a / c - 1));
}

export class Moteur {
  readonly etapes: Etape[];
  readonly ftp: number;
  points: Point[] = [];
  /** Les vrais watts pour le dessin : un point toutes les 5 s (moyenne), pour rester léger sur 2 h. */
  trace: { x: number; w: number }[] = [];
  private sTour = new Somme();
  private sSeance = new Somme();
  private tourPrec: Moyennes | null = null;
  rr: { ts: number; s: number }[] = [];   // battements (ceinture), pour le .fit
  tours: Tour[] = [];
  private i = 0;
  private tEtape = 0;           // secondes chronométrées dans l'étape
  private tTotal = 0;
  private dernierTic = 0;
  private dernierPoint = 0;
  private pause: Etat["pause"] = "manuelle";   // on démarre au premier coup de pédale
  private demarre = false;
  private fini = false;
  private erg = true;
  private ajust = 1;            // −/+ 5 %
  private pente = 1;            // % en mode résistance
  // Col (05/11/2026, Martin : « faut que ça reste la réalité, je veux juste gérer
  // mes pignons ») : la VRAIE pente, et − / + passent des pignons virtuels, comme
  // le Zwift Ride. Au pignon neutre, le home-trainer reçoit la pente telle quelle
  // (un vrai vélo y passe ses vraies vitesses).
  private pignon = PIGNON_NEUTRE;
  // Seulement avec un guidon branché (Martin : « sinon démerde-toi avec ta vraie cassette »).
  private virtuels = false;
  private wBpm: number;         // watts tenus par la régulation cardio
  private derniereRegul = 0;
  private bas = 0;              // depuis quand la cadence est basse (ms), 0 = non
  private soulagement = false;
  private arret = 0;
  private readonly rampe: boolean;
  private lache = 0;            // rampe : depuis quand on ne suit plus (ms)
  private debutTour = 0;
  private m = 0;                // distance (m)
  private recents: { t: number; w: number }[] = [];   // pour la puissance 3 s
  private recentsCad: Mesure[] = [];                    // pour la cadence 3 s
  private recentsPed: Mesure[] = [];                    // capteur de puissance 3 s, affiché à côté
  // Mesures : la plus récente de chaque source, avec son heure
  private ht: { w?: number; cad?: number; kmh?: number; t: number } = { t: 0 };
  private ped: { w?: number; cad?: number; t: number } = { t: 0 };
  private cardio: { bpm?: number; t: number } = { t: 0 };
  private cmp = { ht: 0, ped: 0, n: 0 };   // toute la séance : home-trainer et capteur, seconde par seconde

  private masse: number;
  private cp: number | null;
  private w0: number | null;
  private res: Reserve | null;
  private miniRes = 1;
  // « À ta réserve » (27/12/2026) : l'effort dure jusqu'à 20 % de réserve, la récup jusqu'à 70 %.
  private readonly adapte: boolean;
  private ajouts = 0;           // répétitions courtes ajoutées
  private poidsKg: number;
  readonly col: Col | null;
  private dCol = 0;             // mètres montés sur le profil
  private kmh = 0;

  constructor(blocs: Bloc[], profil: Profil) {
    this.etapes = aplatir(resoudreCoeur(blocs, profil.zonesFc, profil.fcMax));
    const ftp = profil.ftp;
    this.ftp = ftp > 0 ? ftp : 200;
    this.poidsKg = profil.poids && profil.poids > 30 ? profil.poids : 72;
    this.masse = this.poidsKg + 9;   // + vélo
    // Réserve : modèle de la puissance critique (CP, W'), recharge de Skiba
    // (forme différentielle, Skiba et al. 2015) : elle se vide au-dessus de
    // CP du surplus de watts, se recharge en dessous d'autant plus vite
    // qu'on est loin sous CP et qu'elle est vide.
    this.cp = profil.cp && profil.cp > 50 ? profil.cp : null;
    this.w0 = this.cp && profil.wPrime && profil.wPrime > 1000 ? profil.wPrime : null;
    const depart = 1 - Math.min(0.35, Math.max(0, profil.baisseDepart ?? 0));   // la fatigue des jours d'avant et du jour
    this.res = this.cp && this.w0 ? new Reserve({ cp: this.cp, w0: this.w0, kg: this.poidsKg, depart }) : null;
    this.miniRes = this.res?.part ?? 1;
    this.adapte = !!profil.adapte && !!this.res && !profil.rampe && !profil.col;
    // Un col : pas d'étapes, la pente du profil pilote le home-trainer (mode simulation)
    this.col = profil.col ?? null;
    if (this.col) this.erg = false;
    this.wBpm = Math.round(this.ftp * LIBRE_PCT);
    if (!this.etapes.length) this.erg = false;     // sortie libre : résistance
    this.rampe = !!profil.rampe && this.etapes.length > 2;
  }
  /** L'étape où l'on ne pédale pas (« 0 W ») : pas de pause automatique. */
  private sansPedaler = (e: Etape | null | undefined) => !!e && e.cible.type === "w" && e.cible.max === 0 && !e.rampe;

  mesurer(src: "ht" | "pedales" | "cardio", m: { watts?: number; cadence?: number; vitesse?: number; bpm?: number; rr?: number[] }, t: number) {
    if (src === "ht") this.ht = { w: m.watts ?? this.ht.w, cad: m.cadence ?? this.ht.cad, kmh: m.vitesse ?? this.ht.kmh, t };
    if (src === "pedales") this.ped = { w: m.watts ?? this.ped.w, cad: m.cadence ?? this.ped.cad, t };
    if (src === "cardio" || m.bpm) this.cardio = { bpm: m.bpm, t };
    if (m.rr?.length && this.pause === "non" && !this.fini) for (const s of m.rr) if (s > 0.25 && s < 2.5) this.rr.push({ ts: t, s });
  }

  // Une mesure de plus de 3 s est périmée (capteur perdu, pédalier à l'arrêt).
  private frais = (t0: number, now: number) => now - t0 < 3000;
  // Le home-trainer se règle sur sa propre mesure : c'est elle qu'on affiche et qu'on garde.
  // Le capteur de puissance est montré à côté, il ne pilote plus rien (Martin, 22/12/2026 :
  // capteur qui lisait bas → home-trainer recalé jusqu'à +15 %, séance trop dure).
  private wattsMesures(now: number) {
    if (this.frais(this.ht.t, now) && this.ht.w != null) return this.ht.w;
    return this.frais(this.ped.t, now) ? this.ped.w ?? null : null;
  }
  private cadenceMesuree(now: number) {
    if (this.frais(this.ped.t, now) && this.ped.cad != null) return this.ped.cad;
    return this.frais(this.ht.t, now) ? this.ht.cad ?? null : null;
  }
  private bpmMesure(now: number) { return this.frais(this.cardio.t, now) ? this.cardio.bpm ?? null : null; }

  // ─── Commandes ───
  basculerPause() { this.pause = this.pause === "non" ? "manuelle" : "non"; this.demarre = true; }
  suivante() {
    // Rampe : ⏭ pendant la montée = « j'arrête », direct au retour au calme.
    if (this.rampe && this.i > 0 && this.i < this.etapes.length - 1) { this.passer(this.etapes.length - 1); return; }
    if (this.i < this.etapes.length) this.passer(this.i + 1);
  }
  precedente() {
    // Au début d'une étape, revient à la précédente ; sinon recommence l'étape.
    this.passer(this.tEtape < 5 ? Math.max(0, this.i - 1) : this.i);
  }
  /** Guidon branché ou non : sans lui, pas de pignons virtuels, la pente part telle quelle. */
  pignonsVirtuels(oui: boolean) { this.virtuels = oui; if (!oui) this.pignon = PIGNON_NEUTRE; }
  plus() { if (this.col) { if (!this.virtuels) return; this.pignon = Math.min(PIGNONS.length - 1, this.pignon + 1); return; } if (this.erg) this.ajust = Math.min(1.5, Math.round((this.ajust + 0.05) * 100) / 100); else this.pente = Math.min(15, this.pente + 1); }
  moins() { if (this.col) { if (!this.virtuels) return; this.pignon = Math.max(0, this.pignon - 1); return; } if (this.erg) this.ajust = Math.max(0.5, Math.round((this.ajust - 0.05) * 100) / 100); else this.pente = Math.max(-5, this.pente - 1); }
  basculerErg() { this.erg = !this.erg; }
  /**
   * La pente à envoyer pour faire sentir le pignon virtuel. Le couple aux
   * pédales vaut F × r × G (G : plateau / pignon). Pour qu'un home-trainer au
   * rapport fixe fasse sentir le rapport G, il faut F × G / G_neutre, soit
   * (pente + Crr) × G / G_neutre − Crr. La vitesse sur le col, elle, vient
   * toujours de tes watts sur la vraie pente : un pignon change la façon de
   * pousser, pas ce qu'il faut produire pour monter.
   */
  private penteRessentie(): number {
    if (!this.col) return this.pente;
    const vraie = penteA(this.col, this.dCol) / 100, k = PIGNONS[this.pignon] / PIGNONS[PIGNON_NEUTRE];
    return Math.max(-10, Math.min(20, Math.round(((vraie + CRR) * k - CRR) * 1000) / 10));
  }
  /** Toutes les étapes faites (et pas « Terminer » en cours de route). */
  get bouclee() { return this.etapes.length > 0 && this.i >= this.etapes.length; }
  terminer() { this.fermerTour(); this.fini = true; this.pause = "manuelle"; }

  private passer(j: number) {
    this.fermerTour();
    this.i = j; this.tEtape = 0; this.bas = 0; this.soulagement = false;
    if (j >= this.etapes.length && this.etapes.length) this.fini = true;
  }
  private fermerTour() {
    if (this.points.length > this.debutTour) this.tours.push({ debut: this.debutTour, fin: this.points.length - 1, etape: this.i });
    this.debutTour = this.points.length;
    this.tourPrec = this.sTour.moyennes().s ? this.sTour.moyennes() : this.tourPrec;
    this.sTour = new Somme();
  }

  // ─── À ta réserve ───
  private wattsDe(i: number): number | null {
    const e = this.etapes[i];
    return e && e.cible.type === "w" ? wattsCibles(e, e.s / 2, this.ftp) * this.ajust : null;
  }
  /** Un effort au-dessus de la puissance critique, ou la récup qui le suit. */
  private roleDe(i: number): "effort" | "recup" | null {
    if (!this.adapte || !this.cp) return null;
    const w = this.wattsDe(i), avant = this.wattsDe(i - 1), apres = this.wattsDe(i + 1);
    if (w == null || this.etapes[i].rampe || this.etapes[i].lap) return null;
    if (w > 1.03 * this.cp && this.etapes[i].s <= 480) return "effort";
    return w < 0.85 * this.cp && avant != null && avant > 1.03 * this.cp && apres != null && apres > 1.03 * this.cp ? "recup" : null;
  }
  private longue(i: number): boolean {
    const role = this.roleDe(i);
    return role === "effort" ? this.etapes[i].s >= 60 : role === "recup" && this.etapes[i - 1].s >= 60;
  }
  /** Secondes restantes dans l'étape. À ta réserve, les efforts d'au moins 1 min et leurs récups se règlent sur
   *  elle : l'effort dure au moins le quart, la récup la moitié, et jamais plus d'une fois et demie ; tout le reste garde sa durée. */
  private resteDe(i: number): number {
    const e = this.etapes[i]; if (!e) return 0;
    const fixe = e.s - this.tEtape, role = this.roleDe(i), r = this.res;
    if (!this.longue(i) || !r) return fixe;
    const w = this.wattsDe(i)!, cp = r.cp, W = r.p.w0;
    let t: number;
    if (role === "effort") t = w > cp ? (r.w - 0.2 * W) / (w - cp) : fixe;
    else {
      const max = r.plafond * W, but = 0.7 * max;
      t = r.w >= but ? 0 : (Math.log((max - r.w) / (max - but)) * max) / (Math.max(10, cp - w) * r.fatigue.recharge);
    }
    // Jamais plus de 15 % de temps en plus sur toute la séance.
    const plus = Math.min(1.5 * e.s, e.s + Math.max(0, this.rab(i)));
    return Math.min(plus - this.tEtape, Math.max((role === "effort" ? 0.25 : 0.5) * e.s - this.tEtape, t));
  }
  /** Le temps encore ajoutable (s) : 15 % de la séance, moins ce qui est déjà en trop. */
  private rab(i: number): number {
    const prevu = this.etapes.slice(0, i).reduce((a, x) => a + x.s, 0), total = this.etapes.reduce((a, x) => a + x.s, 0);
    return 0.15 * total - (this.tTotal - this.tEtape - prevu);
  }
  /** Fin d'une étape. Efforts courts (30/15) : réserve à 20 %, on saute la fin de la série ; encore plus de
   *  45 % à la dernière répétition, on en refait une (au plus la moitié en plus). */
  private etapeFinie() {
    const e = this.etapes[this.i], r = this.res;
    if (r && this.roleDe(this.i) === "effort" && e.s < 60) {
      const court = (k: number) => (this.roleDe(k) === "effort" && this.etapes[k].s < 60) || (this.roleDe(k) === "recup" && this.etapes[k - 1].s < 60 && this.etapes[k].s < 60);
      let deb = this.i, fin = this.i;
      while (deb > 0 && court(deb - 1)) deb--;
      while (fin + 1 < this.etapes.length && court(fin + 1)) fin++;
      const reps = Math.ceil((fin - deb + 1) / 2);
      if (r.part <= 0.2 && this.i < fin) { this.ajouts = 0; this.passer(fin + 1); return; }
      if (this.i === fin && reps >= 4 && r.part > 0.45 && this.ajouts < Math.floor(reps / 2) && this.rab(this.i + 1) - this.tEtape >= e.s + this.etapes[this.i - 1].s) { this.ajouts++; this.passer(this.i - 1); return; }
      if (this.i === fin) this.ajouts = 0;
    }
    this.passer(this.i + 1);
  }
  /** La réserve sur la séance : au plus bas, et combien de fois elle est passée sous 30 %. */
  bilanReserve(): { mini: number; vidages: number } | null {
    return this.res ? { mini: Math.max(0, this.miniRes), vidages: this.res.vidages } : null;
  }

  // ─── Le temps ───
  tic(now: number): Etat {
    // Le vrai temps écoulé, même si le téléphone a sauté des tics (appli
    // figée ~30 s pendant la Gimenez du 01/11 : le bloc avait duré 4'27).
    // Au-delà d'une minute sans nouvelles, on considère une pause.
    const ecoule = this.dernierTic ? (now - this.dernierTic) / 1000 : 0;
    const dt = ecoule <= 60 ? ecoule : 0;
    this.dernierTic = now;
    const w = this.wattsMesures(now), cad = this.cadenceMesuree(now), bpm = this.bpmMesure(now);
    if (w != null) this.recents.push({ t: now, w });
    while (this.recents.length && now - this.recents[0].t > 3000) this.recents.shift();
    const w3s = this.recents.length ? Math.round(this.recents.reduce((a, x) => a + x.w, 0) / this.recents.length) : null;
    pousser(this.recentsCad, now, cad, 3000);
    pousser(this.recentsPed, now, this.frais(this.ped.t, now) ? this.ped.w ?? null : null, 3000);
    const wCapteur3s = moyenne(this.recentsPed);
    const cad4s = moyenne(this.recentsCad);
    const pedale = (cad ?? 0) >= 20 || (w ?? 0) > 30;

    // Pause automatique et reprise
    if (!this.fini) {
      if (this.pause === "non" && !pedale && !this.sansPedaler(this.etapes[this.i])) {
        this.arret ||= now;
        if (now - this.arret > 3000) this.pause = "auto";
      } else this.arret = 0;
      if (pedale && (this.pause === "auto" || (this.pause === "manuelle" && !this.demarre))) { this.pause = "non"; this.demarre = true; }
    }

    // Les jours d'avant baissent la réserve, pas la puissance critique (22/12/2026 : 30/15 de Chloé,
    // jauge à 0 dès la 5e répétition sur 8 alors qu'elle a tenu les 16 à 234 W, ressenti 7).
    if (this.res && dt > 0 && !this.fini) {
      this.res.avance(this.pause === "non" ? (w ?? 0) : 0, dt);
      this.miniRes = Math.min(this.miniRes, this.res.part);
    }

    const e = this.etapes[this.i] ?? null;
    if (this.pause === "non" && !this.fini) {
      this.tEtape += dt; this.tTotal += dt;
      if (e && !e.lap && this.resteDe(this.i) <= 0) this.etapeFinie();
    }
    const et = this.etapes[this.i] ?? null;
    // Col : on avance sur le profil à la vitesse que donnent tes watts sur cette pente
    if (this.col && !this.fini) {
      const total = this.col.km * 1000;
      const p = penteA(this.col, this.dCol);
      this.kmh = this.pause === "non" ? vitesseSurPente(w ?? 0, this.masse, p) : 0;
      if (this.pause === "non" && dt > 0) {
        const avant = this.dCol;
        this.dCol = Math.min(total, this.dCol + (this.kmh / 3.6) * dt);
        if (Math.floor(this.dCol / 1000) > Math.floor(avant / 1000)) this.fermerTour();   // un tour par km
        if (this.dCol >= total) { this.fermerTour(); this.fini = true; }
      }
    }

    // Cible et consigne
    let cible: number | null = null;
    let consigne: Consigne = { type: "pente", pct: this.pente };
    let alerte: string | null = null;
    if (et && !this.fini) {
      if (et.cible.type === "bpm" && et.cible.max > 0) {
        if (bpm != null && now - this.derniereRegul > 15000 && this.pause === "non") {
          if (bpm > et.cible.max) this.wBpm -= 5;
          else if (bpm < et.cible.min) this.wBpm += 5;
          this.wBpm = Math.max(Math.round(this.ftp * 0.3), Math.min(Math.round(this.ftp * 1.1), this.wBpm));
          this.derniereRegul = now;
        }
        cible = this.wBpm;
      } else cible = wattsCibles(et, this.tEtape, this.ftp);
      cible = Math.round(cible * this.ajust);
      const sprint = cible > this.ftp * 1.5 && et.s <= 30;
      if (this.erg && !sprint) {
        // Cadence qui s'effondre
        const seuil = 25;
        if (cad != null && cad < seuil && this.pause === "non") { this.bas ||= now; if (now - this.bas > 3000) this.soulagement = true; }
        else this.bas = 0;
        if (this.soulagement && cad != null && cad >= seuil + 15) this.soulagement = false;
        if (this.soulagement) alerte = "Cadence trop basse : on relâche, relance les jambes";
        consigne = this.soulagement ? { type: "pente", pct: 0 } : { type: "erg", w: cible };
        // Anticipation : le home-trainer met 2 à 4 s à suivre une nouvelle
        // consigne ; on envoie celle de l'étape suivante 2 s avant le changement.
        const apres = this.etapes[this.i + 1];
        if (!this.soulagement && !et.lap && this.resteDe(this.i) <= 2 && apres && apres.cible.type === "w") {
          const wSuivant = Math.round(wattsCibles(apres, 0, this.ftp) * this.ajust);
          if (!(wSuivant > this.ftp * 1.5 && apres.s <= 30)) consigne = { type: "erg", w: wSuivant };
        }
      } else if (sprint) {
        consigne = { type: "pente", pct: 4 };
        alerte = "Sprint : à fond !";
      }
      if (et.lap && this.tEtape >= et.s) alerte = "Appuie sur ⏭ quand tu es prêt";
    }
    if (this.col) consigne = { type: "pente", pct: this.penteRessentie() };
    if (this.pause !== "non" && !this.fini) consigne = { type: "pente", pct: 0 };
    if (this.sansPedaler(et) && !this.fini) { consigne = { type: "pente", pct: 0 }; alerte = "Arrête de pédaler, reste assis sans bouger"; }
    // Rampe : quand on ne suit plus, c'est fini — retour au calme.
    if (this.rampe && et && !this.fini && this.pause === "non" && this.i > 0 && this.i < this.etapes.length - 1 && cible) {
      const lache = (cad != null && cad < 40) || (w3s != null && w3s < 0.85 * cible);
      if (lache) { this.lache ||= now; if (now - this.lache > ((cad ?? 99) < 40 ? 5000 : 10000)) { this.lache = 0; this.passer(this.etapes.length - 1); alerte = "Bravo, c'est fini ! Retour au calme"; } }
      else this.lache = 0;
    }

    // En pause, le rattrapage repart de zéro : sinon la reprise ajoute la pause à la sortie.
    if (this.pause !== "non") this.dernierPoint = 0;
    // Enregistrement : un point par seconde, hors pause. Des tics sautés
    // (moins d'une minute) se rattrapent : une seconde = un point, toujours.
    if (this.pause === "non" && !this.fini && now - this.dernierPoint >= PAS) {
      const manque = this.dernierPoint && now - this.dernierPoint <= 60_000 ? Math.floor((now - this.dernierPoint) / PAS) : 1;
      // Jamais la vitesse envoyée par le home-trainer : c'est celle de sa roue, elle suit le
      // pignon et pas l'effort (13 km pour 44 min de tempo, 22/12/2026). Tes watts, sur le plat.
      const kmh = this.col ? this.kmh : vitesseDepuisWatts(w ?? 0, this.masse);
      for (let n = manque; n >= 1; n--) {
        const ts = n === 1 ? now : now - (n - 1) * PAS;
        if (this.col) this.m = this.dCol;
        else this.m += kmh / 3.6;
        const x = this.etapes.slice(0, this.i).reduce((a, e2) => a + e2.s, 0) + Math.min(this.tEtape, et?.s ?? this.tEtape);
        const pt: Point = { ts, w, cad, bpm, kmh, m: Math.round(this.m), c: cible, x };
        this.points.push(pt);
        this.sTour.ajouter(pt); this.sSeance.ajouter(pt);
        if (this.points.length % 5 === 0) {
          const der = this.points.slice(-5);
          this.trace.push({ x, w: der.reduce((a, q) => a + (q.w ?? 0), 0) / 5 });
        }
      }
      this.dernierPoint = now;
      if (w != null && this.frais(this.ped.t, now) && this.frais(this.ht.t, now) && this.ht.w != null && this.ped.w != null) {
        if (this.ped.w >= 50) { this.cmp.ht += this.ht.w; this.cmp.ped += this.ped.w; this.cmp.n++; }
      }
    }

    const reste = et && !et.lap ? Math.max(0, this.resteDe(this.i)) : null;
    return {
      i: this.i, etape: et, suivante: this.etapes[this.i + 1] ?? null,
      tEtape: this.tEtape, resteEtape: reste, tTotal: this.tTotal,
      dureeTotale: this.etapes.reduce((a, x) => a + x.s, 0),
      cible, consigne, watts: w, cadence: cad, bpm,
      pause: this.pause, fini: this.fini, erg: this.erg, ajust: this.ajust, pente: this.pente,
      alerte, attendLap: !!(et?.lap && this.tEtape >= et.s),
      reserve: this.res ? Math.max(0, Math.min(1, this.res.part)) : null,
      butReserve: et && this.longue(this.i) ? (this.roleDe(this.i) === "effort" ? 20 : 70) : null,
      w3s, wCapteur3s, cad4s,
      col: this.col ? { d: this.dCol, total: this.col.km * 1000, pente: penteA(this.col, this.dCol), alt: altitudeA(this.col, this.dCol), kmh: this.kmh, pignon: this.pignon + 1, pignons: PIGNONS.length, virtuels: this.virtuels } : null,
      // Des sommes tenues au fil de l'eau : rien n'est recalculé sur toute la séance à chaque image
      tour: this.sTour.moyennes(),
      tourPrec: this.tourPrec,
      seance: { w: this.sSeance.moyennes().w, kj: Math.round(this.sSeance.joules / 1000), km: Math.round(this.m / 100) / 10 },
    };
  }

  /** Home-trainer contre capteur de puissance, en moyenne sur la séance (17/12/2026,
   *  « le home-trainer dit 140 pour 180 ? ») : null sans capteur ou sous 1 min de mesures
   *  à plus de 50 W. Les watts gardés sont ceux du capteur ; l'écart, lui, se perdait. */
  comparatif(): { ht: number; capteur: number; s: number } | null {
    if (this.cmp.n < 60) return null;
    return { ht: Math.round(this.cmp.ht / this.cmp.n), capteur: Math.round(this.cmp.ped / this.cmp.n), s: this.cmp.n };
  }
}

class Somme {
  private n = 0; private w = 0; private nw = 0; private b = 0; private nb = 0; private c = 0; private nc = 0;
  joules = 0;
  ajouter(p: Point) {
    this.n++;
    if (p.w != null) { this.w += p.w; this.nw++; this.joules += p.w; }
    if (p.bpm != null) { this.b += p.bpm; this.nb++; }
    if (p.cad != null) { this.c += p.cad; this.nc++; }
  }
  moyennes(): Moyennes {
    const r = (s: number, n: number) => (n ? Math.round(s / n) : null);
    return { w: r(this.w, this.nw), bpm: r(this.b, this.nb), cad: r(this.c, this.nc), s: this.n };
  }
}

/** Vitesse en montée (ou descente) pour une puissance : poids + roulement + air
 *  (CdA 0,32, Crr 0,004, air 1,2). Sur un col, c'est elle qui fait avancer. */
export function vitesseSurPente(w: number, masse: number, pentePct: number): number {
  const th = Math.atan(pentePct / 100), g = 9.81;
  const fixe = masse * g * (0.004 * Math.cos(th) + Math.sin(th));
  let v = 5;
  for (let k = 0; k < 30; k++) {
    const f = fixe * v + 0.5 * 1.2 * 0.32 * v ** 3 - Math.max(0, w);
    const d = fixe + 1.5 * 1.2 * 0.32 * v ** 2;
    if (Math.abs(d) < 1e-6) break;
    v = Math.max(0.3, v - f / d);
  }
  return w <= 0 && pentePct >= 0 ? 0 : v * 3.6;
}

/** Le temps d'un col à puissance constante (s) : « À ton rythme : environ 24 min ». */
export function tempsCol(col: Col, w: number, masse: number): number {
  let t = 0;
  for (let i = 0; i < col.pentes.length; i++) {
    const long = Math.min(PAS_COL, col.km * 1000 - i * PAS_COL);
    if (long <= 0) break;
    t += long / Math.max(0.5, vitesseSurPente(w, masse, col.pentes[i]) / 3.6);
  }
  return Math.round(t);
}

/** Vitesse sur le plat pour une puissance (masse cycliste + vélo, CdA 0,32, Crr 0,004). */
export function vitesseDepuisWatts(w: number, masse = 81): number {
  if (w <= 0) return 0;
  let v = 8;
  for (let k = 0; k < 20; k++) {
    const f = 0.004 * masse * 9.81 * v + 0.5 * 1.2 * 0.32 * v ** 3 - w;
    const d = 0.004 * masse * 9.81 + 1.5 * 1.2 * 0.32 * v ** 2;
    v -= f / d;
  }
  return Math.max(0, v * 3.6);
}
