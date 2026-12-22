// Fichier partagé app ↔ site : copie de App-Coach/lib/scene-du-jour.ts — garder les deux identiques.
// Quels mouvements le bonhomme de la carte du jour fait-il ? Les exercices de la séance
// (chrono, sinon lignes de la salle), sans doublon. Course, vélo, natation, ski… : voir lib/allures.ts.
import { mouvementPour, type Mouvement } from "./mouvements";
import { lireSeanceSalle } from "./salle";

export function mouvementsDuJour(s: { sport?: string | null; timer_sequence?: unknown; planned_inter?: string | null }): Mouvement[] {
  const noms: { label: string; cue: string | null }[] =
    s.sport !== "Muscu" && Array.isArray(s.timer_sequence) && s.timer_sequence.length
      ? s.timer_sequence.filter((e: any) => e?.type === "work" && e.label).map((e: any) => ({ label: String(e.label), cue: e.cue ?? null }))
      : s.sport === "Muscu" || s.sport === "Renfo" ? lireSeanceSalle(s.planned_inter).map((e) => ({ label: e.nom.toUpperCase(), cue: null }))
      : [];
  const vus = new Map<string, Mouvement>();
  for (const n of noms) { const m = mouvementPour(n.label, n.cue, "work"); if (m && !vus.has(m.id)) vus.set(m.id, m); }
  return [...vus.values()];
}
