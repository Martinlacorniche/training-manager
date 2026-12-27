// Copie de App-Coach/lib/ht/reserve.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// La réserve rejouée sur une sortie (27/12/2026) : UNE règle pour le
// home-trainer (moteur.ts), le compteur Garmin (compteur-garmin/commun/Reserve.mc)
// et le serveur (copie exacte dans supabase/functions/_shared/reserve.ts,
// vérifiée par tests/ht/reserve.test.ts). Fonctions pures.
//
// Corrigé le 27/12/2026 sur les vraies sorties : avec W' = 16 kJ et la fatigue
// d'origine, la réserve de Martin tombait à zéro sur 10 sorties sur 51 alors
// qu'il appuyait encore (même à 4/10 de ressenti). D'où la fatigue divisée par
// deux, et une réserve agrandie quand une sortie prouve qu'elle est trop petite.
// ─────────────────────────────────────────────────────────────────────────

/** Fatigue de la réserve selon le travail déjà fait (kJ/kg pondérés) et les vidages. */
export function fatigueReserve(kjkg: number, epuisements: number): { cp: number; w: number; recharge: number } {
  const k = Math.max(0, kjkg);
  return {
    cp: 1 - 0.5 * Math.min(0.15, 0.0027 * k),
    w: 1 - 0.25 * Math.min(1, k / 15),
    recharge: Math.max(0.6, Math.pow(0.88, Math.max(0, epuisements - 1))),
  };
}

/** Le travail ne fatigue pas pareil selon l'intensité : 1,5 au-dessus de CP, 1 au tempo, 0,6 en dessous. */
export function poidsTravail(p: number, cp: number): number {
  return p > cp ? 1.5 : p >= 0.75 * cp ? 1 : 0.6;
}

export type ParamsReserve = { cp: number; w0: number; kg: number; depart?: number };

/** L'état de la réserve, avancé pas à pas. */
export class Reserve {
  w: number; travail = 0; vidages = 0; manque = 0; private arme = true;
  constructor(readonly p: ParamsReserve) { this.w = p.w0 * (p.depart ?? 1); }
  get part() { return this.w / this.p.w0; }
  get fatigue() { return fatigueReserve(this.travail / 1000 / this.p.kg, this.vidages); }
  get plafond() { return this.fatigue.w * (this.p.depart ?? 1); }
  /** La puissance critique du moment, fatigue comprise. */
  get cp() { return this.p.cp * this.fatigue.cp; }
  avance(watts: number, dt: number) {
    if (!(dt > 0)) return;
    this.travail += watts * dt * poidsTravail(watts, this.p.cp);
    const f = this.fatigue, cp = this.p.cp * f.cp, max = this.p.w0 * f.w * (this.p.depart ?? 1);
    if (watts > cp) {
      const reste = this.w - (watts - cp) * dt;
      if (reste < 0) this.manque -= reste;   // il appuyait encore, réserve « vide » : elle était trop petite
      this.w = Math.max(0, reste);
    } else this.w = Math.min(max, this.w + ((cp - watts) * (max - this.w) / max) * f.recharge * dt);
    this.w = Math.min(this.w, max);
    if (this.arme && this.w < 0.3 * this.p.w0) { this.vidages++; this.arme = false; }
    else if (!this.arme && this.w > 0.6 * this.p.w0) this.arme = true;
  }
}

export type Bilan = { mini: number; fin: number; vidages: number; manque: number; courbe: number[] };

/** Rejoue une sortie (temps en s, watts moyens de chaque point) : la réserve au plus bas, à la fin, et le nombre de vidages. */
export function rejouer(t: number[], watts: (number | null)[], p: ParamsReserve): Bilan | null {
  const n = Math.min(t.length, watts.length);
  if (n < 10 || !(p.cp > 50) || !(p.w0 > 1000) || !(p.kg > 30)) return null;
  const pas = t.slice(1, n).map((x, i) => x - t[i]).filter((x) => x > 0).sort((a, b) => a - b);
  const normal = pas[Math.floor(pas.length / 2)] || 1;
  const r = new Reserve(p), courbe: number[] = []; let mini = r.part;
  for (let k = 0; k < n; k++) {
    let dt = k ? Math.max(0, t[k] - t[k - 1]) : normal;
    if (dt > 3 * normal) {   // arrêt : on récupère sans pédaler
      for (let s = dt - normal; s > 0; s -= 5) r.avance(0, Math.min(5, s));
      dt = normal;
    }
    for (let s = dt; s > 0; s -= 5) { r.avance(Math.max(0, watts[k] ?? 0), Math.min(5, s)); mini = Math.min(mini, r.part); }
    courbe.push(r.part);
  }
  return { mini, fin: r.part, vidages: r.vidages, manque: r.manque, courbe };
}

/** La vraie taille de la réserve : la plus petite qui rend les sorties possibles. 5 % peuvent rester impossibles
 *  (capteur déréglé), au moins une. Jamais sous celle des meilleurs efforts, au plus 1,6 fois. */
export function calibrer(sorties: { t: number[]; watts: (number | null)[] }[], cp: number, wEfforts: number, kg: number): number {
  const tolere = Math.max(1, Math.round(sorties.length * 0.05));
  for (let i = 0; i < 12; i++) {
    const w0 = wEfforts * (1 + i * 0.05);
    const impossibles = sorties.filter((s) => (rejouer(s.t, s.watts, { cp, w0, kg })?.manque ?? 0) > 500).length;
    if (impossibles <= tolere) return Math.round(w0);
  }
  return Math.round(wEfforts * 1.6);
}

// ─── Avant la séance ───

export type Troncon = { s: number; w: number };
export type Verdict = { etat: "impossible" | "dosee" | "tranquille"; mini: number; texte: string };

/** Où une séance prévue te laisse (étapes en secondes et watts) : trop dure, bien dosée ou tranquille. */
export function verdictSeance(etapes: Troncon[], p: ParamsReserve): Verdict | null {
  if (!(p.cp > 50) || !(p.w0 > 1000) || !(p.kg > 30) || !etapes.length) return null;
  const r = new Reserve(p); let mini = r.part;
  for (const e of etapes) for (let k = 0; k < e.s; k++) { r.avance(e.w, 1); mini = Math.min(mini, r.part); }
  const pct = Math.round(mini * 100);
  if (r.manque > 500) return { etat: "impossible", mini, texte: "Trop dure aujourd'hui : ta réserve sera vide avant la fin." };
  if (mini < 0.1) return { etat: "dosee", mini, texte: `Très dure : il te restera ${pct} % de réserve au plus dur.` };
  if (mini < 0.35) return { etat: "dosee", mini, texte: `Bien dosée : il te restera ${pct} % de réserve au plus dur.` };
  return { etat: "tranquille", mini, texte: `Tu as de la marge : il te restera ${pct} % de réserve au plus dur.` };
}

// ─── Plus tôt dans la journée ───

/** Une sortie déjà faite aujourd'hui entame la réserve de la suivante : sa fatigue (au plus 25 %) s'efface de moitié
 *  toutes les 6 h. [CHOIX] ordre de grandeur, pas une mesure. travail : kJ/kg pondérés ; heures : depuis la fin. */
export function baisseDuJour(sorties: { travail: number; heures: number }[]): number {
  return Math.min(0.25, sorties.reduce((a, x) => a + (1 - fatigueReserve(x.travail, 0).w) * Math.pow(0.5, Math.max(0, x.heures) / 6), 0));
}
/** Le travail pondéré d'une sortie, en kJ/kg. */
export function travailDe(t: number[], watts: (number | null)[], cp: number, kg: number): number {
  let j = 0;
  for (let k = 1; k < Math.min(t.length, watts.length); k++) { const w = Math.max(0, watts[k] ?? 0); j += w * Math.min(120, Math.max(0, t[k] - t[k - 1])) * poidsTravail(w, cp); }
  return j / 1000 / kg;
}
/** Les sorties vélo d'aujourd'hui (départ, durée, courbes) → la baisse de réserve au départ de la suivante. */
export function baisseAujourdhui(sorties: { debut: string; duree_s: number; t: number[]; watts: (number | null)[] }[], cp: number, kg: number, maintenant: number): number {
  return baisseDuJour(sorties.filter((s) => Array.isArray(s.t) && Array.isArray(s.watts) && Date.parse(s.debut) < maintenant)
    .map((s) => ({ travail: travailDe(s.t, s.watts, cp, kg), heures: (maintenant - Date.parse(s.debut) - s.duree_s * 1000) / 3600_000 })));
}

// ─── Après la sortie ───

/** Le bilan en une phrase simple. */
export function phraseBilan(b: { mini: number; vidages: number }): string {
  const pct = Math.round(b.mini * 100);
  if (b.vidages >= 2) return `Tu as vidé ta réserve ${b.vidages} fois. Au plus bas : ${pct} %.`;
  if (b.vidages === 1) return `Tu as vidé ta réserve une fois. Au plus bas : ${pct} %.`;
  if (b.mini < 0.6) return `Tu as bien puisé dans ta réserve. Au plus bas : ${pct} %.`;
  return `Tu as à peine touché à ta réserve. Au plus bas : ${pct} %.`;
}

/** La chaleur baisse la puissance qu'on tient (cp), pas la réserve : −5 % à 35 °C contre 22 °C (Kuo 2026, 12 cyclistes),
 *  soit 0,4 % par degré d'indice chaleur au-dessus de 13 ; l'habitude de la chaleur en efface 70 % (Racinais 2015).
 *  Dehors seulement. La taille de la réserve reste calée sans cette correction. */
export function facteurChaleur(wbgt: number | null | undefined, acclimatation: number | null | undefined): number {
  if (wbgt == null || !Number.isFinite(Number(wbgt))) return 1;
  const a = Math.min(1, Math.max(0, Number(acclimatation) || 0));
  return 1 - Math.min(0.08, 0.004 * Math.max(0, Number(wbgt) - 13) * (1 - 0.7 * a));
}

/** Une puissance critique croyable face à la FTP (sinon, ni conseil ni mode « à ta réserve »). */
export function cpCroyable(cp: number | null | undefined, ftp: number | null | undefined): boolean {
  return !!cp && !!ftp && cp > 0.8 * ftp && cp < 1.15 * ftp;
}
