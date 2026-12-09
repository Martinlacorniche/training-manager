// Fichier partagé app ↔ site : copie de App-Coach/supabase/functions/_shared/mouvements-resolution.ts (sauf l'extension de l'import) — garder les deux identiques.
// Le catalogue des mouvements vu par l'IA : texte du prompt + vérification et
// correction des labels du chrono (chaque étape de travail doit tomber sur un
// mouvement qui a une animation dans l'app). Pur : testé sous vitest.
import { CATALOGUE_MOUVEMENTS, type EntreeCatalogue } from "./mouvements-catalogue";

export type TypeEtape = "prep" | "work" | "rest" | "cooldown";
const PHASE_DU_TYPE: Record<string, "echauffement" | "travail" | "calme"> = { prep: "echauffement", work: "travail", cooldown: "calme" };

export const norm = (s: string) =>
  String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

// Les étapes qui doivent porter un mouvement du catalogue (le repos est libre).
export const etapeAvecMouvement = (type: string) => type === "prep" || type === "work" || type === "cooldown";

// Le catalogue en texte, pour le prompt système (constant : le cache du prompt reste valable).
// Le renfo garde son catalogue habituel : les machines ajoutées pour le mode salle (muscu, 09/12/2026)
// n'y entrent pas (Martin : « attention à pas mélanger muscu et renfo », « renfo reste notre modèle habituel »).
const SALLE_DU_RENFO = new Set(["roue-abdominale", "extension-lombaire", "leg-extension", "leg-curl", "mollets-machine", "presse-cuisses", "front-squat", "squat-barre", "souleve-de-terre-roumain", "souleve-de-terre", "good-morning", "developpe-incline", "developpe-couche", "developpe-militaire", "rowing-barre", "hip-thrust", "rowing-inverse", "tractions-supination", "tractions", "face-pull", "tirage-vertical", "tirage-horizontal", "dips-barres"]);
export function catalogueEnTexte(): string {
  const ligne = (phase: "echauffement" | "travail" | "calme") =>
    CATALOGUE_MOUVEMENTS.filter((e) => (e.famille === "Salle" ? SALLE_DU_RENFO.has(e.id) : e.famille !== "Machines") && e.phases.includes(phase)).map((e) => e.label + (e.cote ? " [G/D]" : "")).join(" | ");
  return `ÉCHAUFFEMENT (étapes "prep") :\n${ligne("echauffement")}\n\nCIRCUIT (étapes "work") :\n${ligne("travail")}\n\nRETOUR AU CALME (étapes "cooldown") :\n${ligne("calme")}`;
}

const COTE_G = /\bGAUCHE\b/, COTE_D = /\bDROITE?\b/;
// Mots sans sens pour le rapprochement.
const VIDES = new Set(["DE", "DU", "DES", "LA", "LE", "LES", "L", "D", "A", "AU", "AUX", "SUR", "UN", "UNE", "EN", "ET", "AVEC"]);
// Singulier approximatif (« FENTES » ~ « FENTE »).
const racine = (t: string) => (t.length > 3 && t.endsWith("S") ? t.slice(0, -1) : t);
const jetons = (n: string) => n.split(" ").filter((t) => t && !VIDES.has(t) && t !== "GAUCHE" && t !== "DROITE" && t !== "DROIT").map(racine);

// Façons courantes de nommer un mouvement du catalogue autrement (vues sur les séances réelles).
const SYNONYMES: [RegExp, string][] = [
  [/^PLANCHE (SUR LE )?(COTE|LATERALE?)|^(GAINAGE|PLANCHE) COTE/, "gainage-lateral"],
  [/POSITION (DE L )?ENFANT|^ENFANT$|CHILD/, "posture-enfant"],
  [/^CUISSES?\b|^QUADRI/, "etirement-quadriceps"],
  [/^DOS (AU )?SOL|GENOUX? (A|AU) (LA )?POITRINE/, "lombaires"],
  [/^FESSIERS? (ETIREMENT|ETIRE)|^PIGEON|FIGURE 4/, "etirement-figure-4"],
  [/^(ETIREMENT )?(ISCHIO|ARRIERE (DE )?CUISSE)/, "etirement-ischios"],
  [/^(ETIREMENT )?MOLLETS?$/, "etirement-mollets"],
];

export type Resolution = { label: string; id: string } | null;

// Rend le label canonique du catalogue (avec GAUCHE / DROITE si besoin) ou null.
export function resoudreLabel(labelIA: string, type: string, catalogue: EntreeCatalogue[] = CATALOGUE_MOUVEMENTS): Resolution {
  const phase = PHASE_DU_TYPE[type];
  if (!phase) return null;
  // prep/work : tout mouvement d'échauffement ou de travail se dessine ; cooldown : seulement le retour au calme.
  const permis = (e: EntreeCatalogue) => (phase === "calme" ? e.phases.includes("calme") : e.phases.includes("echauffement") || e.phases.includes("travail"));
  const n = norm(labelIA);
  if (!n) return null;
  const gauche = COTE_G.test(n), droite = COTE_D.test(n);
  const cote = gauche && !droite ? " GAUCHE" : droite && !gauche ? " DROITE" : "";
  const finir = (e: EntreeCatalogue): Resolution => ({ id: e.id, label: e.label + (e.cote ? cote : "") });
  const liste = catalogue.filter(permis);
  // 1. Correspondance exacte (accents, casse et ponctuation ignorés), côté retiré.
  const sansCote = n.replace(/\b(GAUCHE|DROITE?)\b/g, " ").replace(/\s+/g, " ").trim();
  const exact = liste.find((e) => norm(e.label) === sansCote || norm(e.id.replace(/-/g, " ")) === sansCote);
  if (exact) return finir(exact);
  // 1 bis. Synonymes courants.
  for (const [re, id] of SYNONYMES) {
    if (!re.test(sansCote)) continue;
    const e = liste.find((x) => x.id === id);
    if (e) return finir(e);
  }
  // 2. Le plus proche : recouvrement des mots (les deux sens), seuil strict pour ne pas inventer.
  const tj = new Set(jetons(n));
  if (!tj.size) return null;
  let meilleur: EntreeCatalogue | null = null, score = 0, egalite = false;
  for (const e of liste) {
    const ej = new Set(jetons(norm(e.label)));
    let commun = 0;
    for (const t of tj) if (ej.has(t)) commun++;
    if (!commun) continue;
    const s = commun / Math.max(tj.size, ej.size) + commun / (tj.size + ej.size);
    if (s > score + 1e-9) { meilleur = e; score = s; egalite = false; } else if (Math.abs(s - score) <= 1e-9) egalite = true;
  }
  if (meilleur && !egalite && score >= 1.1) return finir(meilleur);
  return null;
}

// Corrige tous les labels d'une liste d'étapes. Rend les étapes corrigées et les labels qu'aucun mouvement ne couvre.
export function corrigerEtapes<T extends { type: string; label: string }>(etapes: T[]): { etapes: T[]; inconnus: string[] } {
  const inconnus: string[] = [];
  const out = etapes.map((s) => {
    if (!etapeAvecMouvement(s.type)) return s;
    const r = resoudreLabel(s.label, s.type);
    if (!r) { inconnus.push(`${s.label} (${s.type})`); return s; }
    return { ...s, label: r.label };
  });
  return { etapes: out, inconnus };
}
