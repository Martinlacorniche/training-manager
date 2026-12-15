// ─────────────────────────────────────────────────────────────────────────
// Le bilan d'une séance salle en mots simples (15/12/2026, Martin : « je suis nul
// à la salle, faut reformuler la séance et les progressions »).
// Machine par machine : la charge du jour, comparée à la DERNIÈRE séance sur la même
// machine (jamais aux autres, pas de record). Une baisse ne se commente pas.
// ─────────────────────────────────────────────────────────────────────────

type Serie = { mouvement?: string; nom?: string; kg: number; reps: number };
export type SeanceAvant = { date: string; series: Serie[] };
export type Sens = "monte" | "pareil" | "baisse" | "premiere";
export type LigneBilan = { cle: string; nom: string; kg: number; series: Serie[]; avant: { date: string; kg: number } | null; sens: Sens };

const cleDe = (s: Serie) => s.mouvement || s.nom || "?";
const valides = (l: unknown): Serie[] => (Array.isArray(l) ? l.filter((s: any) => s && s.kg >= 0 && s.reps > 0) : []);

/** Le poids d'une voiture, pour donner une image du total soulevé. */
const VOITURE_KG = 1200;

/** « 6 250 kg soulevés en tout, soit environ 5 voitures » : null sous une voiture. */
export function voitures(tonnage: number): number | null {
  const n = Math.round(tonnage / VOITURE_KG);
  return n >= 1 ? n : null;
}

/** « 2026-12-09 » → « 9/12 ». */
export const jourCourt = (d: string) => { const [, m, j] = d.split("-"); return `${Number(j)}/${Number(m)}`; };

/**
 * Les lignes du bilan, dans l'ordre où les machines ont été faites.
 * `avant` : les séances salle d'avant, de la plus récente à la plus ancienne.
 */
export function bilanSalle(series: unknown, avant: SeanceAvant[]): LigneBilan[] {
  const out: LigneBilan[] = [];
  for (const s of valides(series)) {
    const cle = cleDe(s);
    let l = out.find((x) => x.cle === cle);
    if (!l) { l = { cle, nom: s.nom || s.mouvement || "Exercice", kg: 0, series: [], avant: null, sens: "premiere" }; out.push(l); }
    l.series.push(s);
    l.kg = Math.max(l.kg, s.kg);
  }
  for (const l of out) {
    for (const a of avant) {
      const ss = valides(a.series).filter((s) => cleDe(s) === l.cle);
      if (!ss.length) continue;
      const kg = Math.max(...ss.map((s) => s.kg));
      l.avant = { date: a.date, kg };
      l.sens = l.kg > kg ? "monte" : l.kg === kg ? "pareil" : "baisse";
      break;
    }
  }
  return out;
}
