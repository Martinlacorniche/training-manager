// Fichier partagé app ↔ site : copie de App-Coach/lib/vignettes-seance.ts — garder les deux identiques.
// Les vignettes en haut de la fiche d'une séance prévue (Martin, 22/12/2026) : le type, l'effort,
// la durée et où la faire, lus d'un coup d'œil. Fonction pure. Fichier partagé app ↔ site.
import { dureeMots, lireDessin } from "./dessin-seance";

export type Vignette = { cle: "type" | "effort" | "duree" | "montre" | "chrono" | "salle" | "ht"; titre: string; valeur: string; icone: string; couleur: string };

export type SeancePrevue = {
  sport?: string | null; intensity?: string | null; test?: unknown; planned_hour?: number | null;
  workout_text?: string | null; planned_inter?: string | null; timer_sequence?: unknown; intervals_pushed_at?: string | null;
};

const EFFORT: Record<string, [string, string]> = { basse: ["Facile", "#16a34a"], moyenne: ["Modéré", "#d97706"], haute: ["Dur", "#dc2626"] };

function typeDe(s: SeancePrevue): [string, string] {
  if (s.test) return ["Test", "flag-checkered"];
  if (s.sport === "Muscu") return ["Force", "dumbbell"];
  if (s.sport === "Renfo") return ["Renfo", "arm-flex"];
  if (s.sport === "Mobilité") return ["Souplesse", "yoga"];
  // Une série répétée : dans les étapes, sinon dans les mots du coach (« 5 × (2' … », « 6 x 400 »).
  const repete = lireDessin(s.workout_text).some((p) => p.repetitions > 1 && p.etapes.some((e) => e.niveau !== "tranquille"))
    || (!s.workout_text && /\b\d+\s*[x×]\s*\(?\d/i.test(s.planned_inter ?? ""));
  if (repete) return ["Fractionné", "chart-bar"];
  if ((s.planned_hour ?? 0) >= 1.5) return ["Longue", "map-marker-distance"];
  return ["En continu", "chart-line-variant"];
}

export function vignettesDe(s: SeancePrevue): Vignette[] {
  const out: Vignette[] = [];
  const [type, icone] = typeDe(s);
  out.push({ cle: "type", titre: "Séance", valeur: type, icone, couleur: "#2563eb" });
  if (s.planned_hour) out.push({ cle: "duree", titre: "Durée", valeur: dureeMots(Math.round(s.planned_hour * 60) * 60), icone: "clock-outline", couleur: "#7c3aed" });
  const e = EFFORT[s.intensity ?? ""];
  if (e) out.push({ cle: "effort", titre: "Effort", valeur: e[0], icone: "speedometer", couleur: e[1] });
  // Où elle t'attend. La même liaison sert la montre et le compteur : à vélo on dit les deux.
  if (s.intervals_pushed_at) out.push({ cle: "montre", titre: s.sport === "Vélo" ? "Montre / compteur" : "Montre", valeur: "Envoyée", icone: "watch-variant", couleur: "#0891b2" });
  else if (s.sport === "Muscu") out.push({ cle: "salle", titre: "À la salle", valeur: "Guidée", icone: "weight-lifter", couleur: "#0891b2" });
  else if (Array.isArray(s.timer_sequence) && s.timer_sequence.length) out.push({ cle: "chrono", titre: "Chrono", valeur: "Prêt", icone: "timer-outline", couleur: "#0891b2" });
  else if (s.sport === "Vélo" && s.workout_text) out.push({ cle: "ht", titre: "Home-trainer", valeur: "Prêt", icone: "bike-fast", couleur: "#0891b2" });
  return out;
}
