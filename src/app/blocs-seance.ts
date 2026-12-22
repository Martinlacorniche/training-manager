// Fichier partagé app ↔ site : copie de App-Coach/lib/blocs-seance.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// Bloc par bloc (22/12/2026) : chaque effort prévu est cherché dans la vraie
// sortie (l'échauffement a pu durer moins longtemps), puis jugé sur SA durée.
// Avant, l'app prenait les « meilleures 15 min » : sur 3 × 10′ elle y mêlait la
// récup et disait « tu pouvais pousser » à une séance pile dans les watts.
// Vélo : les watts. Course : les allures écrites (allures-tenues.ts).
// Pur, sans réseau. Fichier partagé app ↔ site : Site-Coach/src/app/blocs-seance.ts
// en est la copie — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
import { lireDessin } from "./dessin-seance";
import { alluresTenues, MARGE, mmss, type Tour } from "./allures-tenues";

export type EtatBloc = "tenu" | "dessous" | "dessus" | "pas_fait";
export type Bloc = {
  etat: EtatBloc;
  prevu: number;                  // watts, ou s/km (milieu de la plage)
  fait: number | null;            // même unité ; null = pas fait
  fc: number | null; fcMax: number | null;
  prevuDebut: number; prevuFin: number;     // secondes, dans le plan
  debut: number | null; fin: number | null; // secondes, dans la sortie
};
export type BlocsSeance = { unite: "W" | "allure"; mot: "bloc" | "série"; blocs: Bloc[] };

const COURT = 90;                 // un effort plus court (30/15) se juge par série entière
const PAS_FAIT = 0.75;            // sous 75 % de la cible, il ne faisait pas ce bloc
const TENU = 0.07;                // ± 7 %, comme blocTenu (superposition.ts)

type Effort = { debut: number; fin: number; watts: number };

/** Les efforts du plan, en watts : étapes dures qui se suivent réunies ; séries courtes prises entières. */
function effortsPrevus(workoutText: string | null | undefined, ftp: number | null): { efforts: Effort[]; mot: BlocsSeance["mot"] } | null {
  const parties = lireDessin(workoutText, ftp);
  if (!parties.length || parties.some((p) => p.palier)) return null;
  const efforts: (Effort & { serie: boolean })[] = [];
  let x = 0, ouvert: (Effort & { serie: boolean }) | null = null;
  for (const p of parties) {
    const cible = (e: (typeof p.etapes)[number]) => e.pct && ftp ? ((e.pct[0] + e.pct[1]) / 200) * ftp : e.watts ? (e.watts[0] + e.watts[1]) / 2 : null;
    const dures = p.etapes.map((e) => e.niveau !== "tranquille");
    if (dures.some(Boolean) && p.etapes.some((e) => cible(e) == null)) return null;   // un effort sans watts : on ne juge pas de travers
    // La plus longue suite d'étapes dures d'un tour de la série.
    let max = 0, suite = 0;
    p.etapes.forEach((e, i) => { suite = dures[i] ? suite + e.secondes : 0; max = Math.max(max, suite); });
    const tour = p.etapes.reduce((s, e) => s + e.secondes, 0);
    if (p.repetitions > 1 && max > 0 && max < COURT && dures.some((d) => !d)) {
      const moy = p.etapes.reduce((s, e) => s + cible(e)! * e.secondes, 0) / tour;
      efforts.push({ debut: x, fin: x + tour * p.repetitions, watts: moy, serie: true });
      x += tour * p.repetitions; ouvert = null;
      continue;
    }
    for (let r = 0; r < p.repetitions; r++) p.etapes.forEach((e, i) => {
      if (!dures[i]) { ouvert = null; x += e.secondes; return; }
      const w = cible(e)!;
      if (ouvert) {
        const d = ouvert.fin - ouvert.debut;
        ouvert.watts = (ouvert.watts * d + w * e.secondes) / (d + e.secondes);
        ouvert.fin += e.secondes;
      } else { ouvert = { debut: x, fin: x + e.secondes, watts: w, serie: false }; efforts.push(ouvert); }
      x += e.secondes;
    });
  }
  const gardes = efforts.filter((e) => e.fin - e.debut >= 60);   // une relance isolée de 20 s n'est pas un bloc
  if (!gardes.length || gardes.length > 12) return null;
  return { efforts: gardes, mot: gardes.every((e) => e.serie) && gardes.length > 0 ? "série" : "bloc" };
}

const moyenneFc = (t: number[], hr: number[] | null | undefined, a: number, b: number): { fc: number | null; fcMax: number | null } => {
  let s = 0, n = 0, m = 0;
  if (hr) t.forEach((x, i) => { const v = hr[i]; if (x >= a && x <= b && v > 0) { s += v; n++; if (v > m) m = v; } });
  return n ? { fc: Math.round(s / n), fcMax: Math.round(m) } : { fc: null, fcMax: null };
};

/** Retrouve chaque effort dans la sortie : la fenêtre de SA durée qui colle le mieux à la cible, dans l'ordre. */
function retrouver(efforts: { debut: number; fin: number; cible: number }[], temps: number[], valeurs: number[], pasFait: number) {
  const n = Math.min(temps.length, valeurs.length), bout = temps[n - 1];
  // Le cumul : la moyenne de n'importe quelle fenêtre en deux lectures.
  const E = [0];
  for (let i = 1; i < n; i++) E.push(E[i - 1] + ((valeurs[i] || 0) + (valeurs[i - 1] || 0)) / 2 * (temps[i] - temps[i - 1]));
  const lire = (x: number): number => {
    if (x <= 0) return 0;
    if (x >= bout) return E[n - 1];
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (temps[m] <= x) a = m; else b = m; }
    return E[a] + ((E[b] - E[a]) * (x - temps[a])) / (temps[b] - temps[a] || 1);
  };
  const fenetre = (e: (typeof efforts)[number], decalage: number) => {
    const duree = e.fin - e.debut, bord = Math.min(15, duree * 0.05), debut = e.debut + decalage;
    if (debut < 0 || debut + duree * 0.6 > bout) return null;
    const fin = Math.min(debut + duree, bout), a = debut + bord, b = fin - bord;
    return b > a ? { debut, fin, moyenne: (lire(b) - lire(a)) / (b - a) } : null;
  };
  // Tous les blocs sont placés ENSEMBLE (un par un, un 2e bloc plus fort se faisait passer pour le 1er).
  // L'état = le décalage avec le plan, par pas de 5 s : l'échauffement écourté le change, la récup un peu.
  const PAS = 5, min = -Math.ceil(Math.max(300, efforts[0].debut) / PAS), max = 900 / PAS, N = max - min + 1;
  const cout = (de: number, a: number) => (0.004 * Math.abs(a - de) * PAS) / 60;
  let score = Array.from({ length: N }, (_, o) => (Math.abs((o + min) * PAS) < 20 ? 0 : -cout(0, o + min)));
  const choix: { de: number; fait: boolean }[][] = [];
  efforts.forEach((e, k) => {
    const saut = k === 0 ? 0 : 240 / PAS, gap = k === 0 ? 0 : (e.debut - efforts[k - 1].fin) / PAS;
    const suivant: number[] = [], ch: { de: number; fait: boolean }[] = [];
    for (let o = 0; o < N; o++) {
      let de = o, mieux = score[o];
      for (let q = Math.max(0, o - saut); q <= Math.min(N - 1, o + saut, o + gap); q++) {
        const x = score[q] - (Math.abs(q - o) * PAS < 20 ? 0.0001 * Math.abs(q - o) : cout(q, o));
        if (x > mieux) { mieux = x; de = q; }
      }
      const f = fenetre(e, (o + min) * PAS), r = f ? f.moyenne / e.cible : 0;
      // Au-dessus de la cible ne rapporte presque rien de plus. Pas fait : le décalage ne bouge pas.
      const fait = r >= pasFait && mieux + Math.min(r, 1.03) >= score[o] + pasFait;
      suivant.push(fait ? mieux + Math.min(r, 1.03) : score[o] + pasFait);
      ch.push(fait ? { de, fait } : { de: o, fait });
    }
    score = suivant; choix.push(ch);
  });
  let o = score.indexOf(Math.max(...score));
  const out: ({ debut: number; fin: number; moyenne: number } | null)[] = [];
  for (let k = efforts.length - 1; k >= 0; k--) {
    const c = choix[k][o];
    const d = (o + min) * PAS, f = c.fait ? fenetre(efforts[k], d) : null;
    // À quelques secondes près, c'est l'heure prévue : on ne décale pas pour rien.
    const pile = f && Math.abs(d) < 20 ? fenetre(efforts[k], 0) : null;
    out.unshift(pile && pile.moyenne >= f!.moyenne * 0.985 ? pile : f);
    o = c.de;
  }
  return out;
}

const RIEN = { etat: "pas_fait" as const, fait: null, fc: null, fcMax: null, debut: null, fin: null };

export function blocsPuissance({ workoutText, ftp, t, watts, hr }: {
  workoutText?: string | null; ftp?: number | null; t?: number[] | null; watts?: number[] | null; hr?: number[] | null;
}): BlocsSeance | null {
  if (!t || !watts || t.length < 20 || !watts.some((w) => w > 0)) return null;
  const plan = effortsPrevus(workoutText, ftp && ftp > 0 ? ftp : null);
  if (!plan) return null;
  const temps = t.map((x) => x - t[0]);
  const faits = retrouver(plan.efforts.map((e) => ({ ...e, cible: e.watts })), temps, watts, PAS_FAIT);
  return {
    unite: "W", mot: plan.mot,
    blocs: plan.efforts.map((e, i): Bloc => {
      const base = { prevu: Math.round(e.watts), prevuDebut: e.debut, prevuFin: e.fin }, f = faits[i];
      if (!f) return { ...base, ...RIEN };
      const r = f.moyenne / e.watts;
      return { ...base, etat: r < 1 - TENU ? "dessous" : r > 1 + TENU ? "dessus" : "tenu", fait: Math.round(f.moyenne), ...moyenneFc(temps, hr, f.debut, f.fin), debut: f.debut, fin: f.fin };
    }),
  };
}

export function blocsAllure({ workoutText, tours, t, v, hr }: {
  workoutText?: string | null; tours?: Tour[] | null; t?: number[] | null; v?: number[] | null; hr?: number[] | null;
}): BlocsSeance | null {
  const r = alluresTenues({ workoutText, tours, t, v });
  if (!r) return null;
  // Les footings de récup ont aussi une allure écrite : on ne juge que les efforts, les plus rapides.
  const milieu = (b: (typeof r.blocs)[number]) => (b.cible![0] + b.cible![1]) / 2;
  const rapide = Math.min(...r.blocs.map(milieu));
  const vus = r.blocs.filter((b) => milieu(b) <= rapide * 1.15 && b.fin - b.debut >= 20);
  if (!vus.length || vus.length > 12) return null;
  const temps = t?.length ? t.map((x) => x - t[0]) : [];
  // Un tour de montre par étape : c'est sûr. Sinon on cherche chaque effort dans la vitesse, comme à vélo.
  const faits = r.source === "tours" ? vus.map((b) => b.fait != null ? { debut: b.debut, fin: b.fin, moyenne: 1000 / b.fait } : null)
    : retrouver(vus.map((b) => ({ debut: b.debut, fin: b.fin, cible: 1000 / milieu(b) })), temps, v!, 0.8);
  return {
    unite: "allure", mot: "bloc",
    blocs: vus.map((b, i): Bloc => {
      const base = { prevu: milieu(b), prevuDebut: b.debut, prevuFin: b.fin }, f = faits[i];
      if (!f || !(f.moyenne > 0)) return { ...base, ...RIEN };
      const fait = 1000 / f.moyenne;
      return { ...base, etat: fait < b.cible![0] - MARGE ? "dessus" : fait > b.cible![1] + MARGE ? "dessous" : "tenu", fait, ...moyenneFc(temps, hr, f.debut, f.fin), debut: f.debut, fin: f.fin };
    }),
  };
}

type Courbes = { t?: number[] | null; watts?: number[] | null; v?: number[] | null; hr?: number[] | null; laps?: Tour[] | null };
/** Les blocs d'une séance, selon son sport ; null = rien de comparable (sortie libre, test, natation…). */
export function blocsDe(s: { sport?: string | null; workout_text?: string | null; test?: unknown }, c: Courbes | null | undefined, ftp: number | null): BlocsSeance | null {
  if (!c || s.test) return null;
  const r = s.sport === "Vélo" ? blocsPuissance({ workoutText: s.workout_text, ftp, t: c.t, watts: c.watts, hr: c.hr })
    : s.sport === "Run" || s.sport === "Trail" ? blocsAllure({ workoutText: s.workout_text, tours: c.laps, t: c.t, v: c.v, hr: c.hr }) : null;
  // Rien de tout ça n'a été fait : il a roulé autre chose, le plan ne sert pas de juge.
  return r && r.blocs.some((b) => b.etat !== "pas_fait") ? r : null;
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;
export const valeurBloc = (x: number, unite: BlocsSeance["unite"]) => (unite === "W" ? `${Math.round(x)} W` : mmss(x));

/** Le verdict d'ensemble et sa phrase. */
export function verdictBlocs(b: BlocsSeance): { conformity: "ok" | "trop_dur" | "trop_facile"; titre: string; prevu: string } {
  const n = b.blocs.length, faits = b.blocs.filter((x) => x.etat !== "pas_fait"), tenus = faits.filter((x) => x.etat === "tenu").length;
  const dessus = faits.filter((x) => x.etat === "dessus").length, dessous = faits.length - tenus - dessus;
  const quoi = b.unite === "W" ? "puissance" : "allure";
  const conformity = tenus >= faits.length / 2 ? "ok" : dessus >= dessous ? "trop_dur" : "trop_facile";
  const titre = n === 1 ? (tenus ? `Pile à la bonne ${quoi}` : dessus ? (b.unite === "W" ? "Plus fort que prévu" : "Plus vite que prévu") : b.unite === "W" ? "Un peu en dessous de la puissance prévue" : "Moins vite que prévu")
    : tenus === faits.length ? `${pluriel(tenus, b.mot)} sur ${n}, pile à la bonne ${quoi}`
    : tenus >= faits.length / 2 ? `${pluriel(tenus, b.mot)} sur ${n} à la bonne ${quoi}`
    : `${pluriel(faits.length, b.mot)} sur ${n}, ${tenus ? "souvent " : ""}${dessus >= dessous ? (b.unite === "W" ? "plus fort que prévu" : "plus vite que prévu") : (b.unite === "W" ? "un peu en dessous de la puissance prévue" : "moins vite que prévu")}`;
  const cibles = [...new Set(b.blocs.map((x) => valeurBloc(x.prevu, b.unite)))];
  const prevu = cibles.length === 1 ? `Prévu : ${cibles[0]}${b.unite === "allure" ? " au km" : ""}${n > 1 ? ` par ${b.mot}` : ""}` : `Prévu : ${cibles.length <= 4 ? cibles.join(", ") : `de ${cibles[0]} à ${cibles[cibles.length - 1]}`}${b.unite === "allure" ? " au km" : ""}`;
  return { conformity, titre, prevu };
}
