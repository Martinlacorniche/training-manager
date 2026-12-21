// Fichier partagé app ↔ site : copie de App-Coach/lib/muscles.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// Les muscles travaillés (09/12/2026) — la carte du corps à la fin d'une
// séance Muscu (mode salle) ou Renfo (chrono), et dans son analyse.
// Pur : ni écran, ni réseau, ni catalogue des dessins. Le site en a une copie
// identique (Site-Coach/src/app/muscles.ts) : garder les deux pareilles.
//
// 12 zones, en mots simples (Martin : « langage d'enfant ») :
//   devant  : épaules, poitrine, bras, abdos, côtés du ventre, hanches
//             (intérieur des cuisses), cuisses avant, mollets ;
//   derrière : épaules, dos, bras, bas du dos, fessiers, hanches (côté des
//             fesses), cuisses arrière, mollets.
// Chaque mouvement du catalogue (lib/mouvements) a ses zones « principales »
// (une série compte 1) et ses zones « d'aide » (une série compte ½).
// L'échauffement et les étirements ne comptent pas : on ne montre que ce qui
// a travaillé. Muscu et Renfo ont chacune leur carte (jamais mélangées).
// ─────────────────────────────────────────────────────────────────────────

export const ZONES = [
  "epaules", "pectoraux", "dos", "bras", "abdos", "obliques",
  "lombaires", "fessiers", "quadriceps", "ischios", "hanches", "mollets",
] as const;
export type Zone = (typeof ZONES)[number];

/** Le nom de chaque zone, en mots simples (légende, accessibilité). */
export const NOM_ZONE: Record<Zone, string> = {
  epaules: "Épaules", pectoraux: "Poitrine", dos: "Dos", bras: "Bras",
  abdos: "Abdos", obliques: "Côtés du ventre", lombaires: "Bas du dos", fessiers: "Fessiers",
  quadriceps: "Cuisses avant", ischios: "Cuisses arrière", hanches: "Hanches", mollets: "Mollets",
};

type Travail = { principal: Zone[]; aide: Zone[] };
const t = (principal: Zone[], aide: Zone[] = []): Travail => ({ principal, aide });

// Les familles qui se ressemblent.
const SQUAT = t(["quadriceps", "fessiers"], ["hanches", "lombaires"]);
const SQUAT_LIBRE = t(["quadriceps", "fessiers"], ["hanches"]);
const FENTE = t(["quadriceps", "fessiers"], ["hanches", "ischios"]);
const PONT = t(["fessiers"], ["ischios", "lombaires"]);
const HIP_THRUST = t(["fessiers"], ["ischios"]);
const ROUMAIN = t(["ischios", "fessiers"], ["lombaires", "dos"]);
const MOLLETS = t(["mollets"]);
const ABDOS = t(["abdos"]);
const PLANCHE = t(["abdos"], ["epaules"]);
const COTE_VENTRE = t(["obliques"], ["abdos", "hanches"]);
const BICEPS = t(["bras"]);
const TRICEPS = t(["bras"]);
const DEVELOPPE = t(["pectoraux"], ["bras", "epaules"]);
const POMPES = t(["pectoraux"], ["bras", "epaules", "abdos"]);
const EPAULES = t(["epaules"], ["bras"]);
const TIRAGE = t(["dos"], ["bras", "epaules"]);
const ABDUCTION = t(["hanches"], ["fessiers"]);
const LEG_CURL = t(["ischios"], ["mollets"]);

/**
 * Ce que fait travailler chaque mouvement, par identifiant du catalogue.
 * Les côtés (« -gauche », « -droite ») retombent sur la racine (voir travailDe).
 */
export const TRAVAIL: Record<string, Travail> = {
  // Ponts, gainage inversé
  "pont-fessier": PONT,
  "gainage-inverse": t(["fessiers", "lombaires"], ["ischios", "epaules"]),
  "gainage-inverse-jambe": t(["fessiers", "lombaires"], ["ischios", "epaules"]),
  // Machines
  "hack-squat": t(["quadriceps"], ["fessiers"]),
  "presse-une-jambe": SQUAT_LIBRE,
  "mollets-presse": MOLLETS,
  "mollets-assis": MOLLETS,
  "machine-fessiers": HIP_THRUST,
  "kick-back-poulie": HIP_THRUST,
  "releve-genou-poulie": t(["hanches"], ["abdos", "quadriceps"]),
  "abducteurs-machine": ABDUCTION,
  "adducteurs-machine": t(["hanches"]),
  "leg-curl-assis": LEG_CURL,
  "chest-press": DEVELOPPE,
  "pec-deck": t(["pectoraux"], ["epaules"]),
  "developpe-epaules-machine": EPAULES,
  "elevations-laterales-machine": t(["epaules"]),
  "rowing-assis-machine": TIRAGE,
  "pull-over-poulie": t(["dos"], ["bras"]),
  "curl-biceps-poulie": BICEPS,
  "triceps-poulie": TRICEPS,
  "crunch-machine": ABDOS,
  "smith-squat": SQUAT,
  "roue-abdominale": t(["abdos"], ["epaules", "obliques"]),
  "extension-lombaire": t(["lombaires"], ["fessiers", "ischios"]),
  "leg-extension": t(["quadriceps"]),
  "leg-curl": LEG_CURL,
  "mollets-machine": MOLLETS,
  "presse-cuisses": SQUAT_LIBRE,
  // Salle (barre, poulies, barres)
  "front-squat": t(["quadriceps"], ["fessiers", "abdos"]),
  "squat-barre": SQUAT,
  "souleve-de-terre-roumain": ROUMAIN,
  "souleve-de-terre": t(["fessiers", "ischios", "lombaires"], ["quadriceps", "dos"]),
  "good-morning": t(["ischios", "lombaires"], ["fessiers"]),
  "developpe-incline": t(["pectoraux", "epaules"], ["bras"]),
  "developpe-couche": DEVELOPPE,
  "developpe-militaire": t(["epaules"], ["bras", "abdos"]),
  "rowing-barre": t(["dos"], ["bras", "lombaires", "epaules"]),
  "hip-thrust": HIP_THRUST,
  "rowing-inverse": TIRAGE,
  "tractions-supination": t(["dos", "bras"]),
  "tractions": t(["dos"], ["bras"]),
  "face-pull": t(["epaules"], ["dos"]),
  "tirage-vertical": t(["dos"], ["bras"]),
  "tirage-horizontal": TIRAGE,
  "dips-barres": t(["pectoraux", "bras"], ["epaules"]),
  "floor-press": DEVELOPPE,
  // Haltères & kettlebell
  "developpe-couche-halteres": DEVELOPPE,
  "ecarte-couche": t(["pectoraux"], ["epaules"]),
  "pull-over": t(["dos", "pectoraux"], ["bras"]),
  "developpe-epaules": EPAULES,
  "elevations-laterales": t(["epaules"]),
  "elevations-frontales": t(["epaules"], ["pectoraux"]),
  "oiseau": t(["epaules"], ["dos"]),
  "renegade-row": t(["dos", "abdos"], ["bras", "obliques", "epaules"]),
  "rowing-un-bras": t(["dos"], ["bras"]),
  "rowing-penche": t(["dos"], ["bras", "lombaires"]),
  "curl-marteau": BICEPS,
  "curl-biceps": BICEPS,
  "extension-triceps-nuque": TRICEPS,
  "kickback-triceps": TRICEPS,
  "extension-triceps": TRICEPS,
  "shrugs": t(["dos"]),
  "souleve-de-terre-une-jambe": t(["ischios", "fessiers"], ["lombaires", "hanches"]),
  "souleve-de-terre-roumain-halteres": ROUMAIN,
  "goblet-squat": t(["quadriceps", "fessiers"], ["abdos", "hanches"]),
  "thruster": t(["quadriceps", "epaules"], ["fessiers", "bras"]),
  "swing-kettlebell": t(["fessiers", "ischios"], ["lombaires", "abdos"]),
  "step-up": SQUAT_LIBRE,
  "montee-marche": SQUAT_LIBRE,
  "step-down": t(["quadriceps", "fessiers"], ["hanches"]),
  "hip-thrust-halteres": HIP_THRUST,
  "hip-thrust-sans-charge": HIP_THRUST,
  "fente-halteres": FENTE,
  "fentes-halteres": FENTE,
  "squat-halteres": SQUAT,
  "marche-fermier": t(["bras", "dos"], ["abdos", "obliques"]),
  // Renfo & mobilité
  "trois-pointes-lateral": t(["obliques"], ["hanches", "epaules"]),
  "gainage-ecart-jambes": t(["abdos"], ["hanches", "epaules"]),
  "chien-arret": t(["lombaires", "fessiers"], ["abdos", "epaules"]),
  "planche-ours": t(["abdos"], ["epaules", "quadriceps"]),
  "marche-ours": t(["abdos", "epaules"], ["quadriceps"]),
  "donkey-kick": HIP_THRUST,
  "fire-hydrant": ABDUCTION,
  "coquillage": ABDUCTION,
  "abduction-couche": ABDUCTION,
  "copenhague": t(["hanches"], ["obliques"]),
  "ischios-nordiques": t(["ischios"]),
  "pompes-pike": t(["epaules"], ["bras", "pectoraux"]),
  "y-t-w": t(["epaules", "dos"]),
  "chenille": t(["abdos"], ["epaules", "ischios"]),
  "pallof-press": t(["obliques"], ["abdos"]),
  "marche-laterale-elastique": ABDUCTION,
  "eversion-elastique": MOLLETS,
  "inversion-elastique": MOLLETS,
  "fente-laterale": t(["quadriceps", "hanches"], ["fessiers"]),
  "sauts-patineur": t(["fessiers", "hanches"], ["quadriceps", "mollets"]),
  "box-jump": t(["quadriceps", "fessiers"], ["mollets"]),
  "saut-avant-arriere-une-jambe": t(["mollets"], ["quadriceps", "hanches"]),
  "rebond-un-pied": MOLLETS,
  "releves-pointes": MOLLETS,
  // Gainage & abdos
  "gainage-lateral-bassin": t(["obliques"], ["hanches"]),
  "gainage-lateral": COTE_VENTRE,
  "planche-toucher-epaule": t(["abdos"], ["epaules", "obliques"]),
  "planche-ecart-saute": t(["abdos"], ["hanches", "epaules"]),
  "mountain-climbers": t(["abdos"], ["epaules", "quadriceps"]),
  "planche-jambe": t(["abdos"], ["fessiers", "epaules"]),
  "planche": PLANCHE,
  "dead-bug": ABDOS,
  "hollow-hold": ABDOS,
  "russian-twist": t(["obliques"], ["abdos"]),
  "crunch-croise": t(["obliques", "abdos"]),
  "crunch-inverse": ABDOS,
  "crunch": ABDOS,
  "touche-talons": t(["obliques"]),
  "essuie-glace": t(["obliques"], ["abdos"]),
  "releve-jambe": ABDOS,
  "releve-jambes": ABDOS,
  "ciseaux": ABDOS,
  "superman": t(["lombaires"], ["fessiers", "dos"]),
  "y-au-sol": t(["dos", "epaules"], ["lombaires"]),
  // Jambes & fessiers
  "squat-saute": t(["quadriceps", "fessiers"], ["mollets"]),
  "pistol-squat": SQUAT_LIBRE,
  "fente-bulgare": t(["quadriceps", "fessiers"], ["hanches"]),
  "squat-tempo": SQUAT_LIBRE,
  "squat": SQUAT_LIBRE,
  "fentes-sautees": t(["quadriceps", "fessiers"], ["mollets"]),
  "fentes-marchees": FENTE,
  "fentes-rotation": t(["quadriceps", "fessiers"], ["obliques"]),
  "fente-arriere": FENTE,
  "fente-avant": FENTE,
  "chaise": t(["quadriceps"]),
  "mollets-sautes": MOLLETS,
  "mollet-unipodal": MOLLETS,
  "mollets": MOLLETS,
  "sauts-une-jambe": t(["quadriceps", "mollets"], ["fessiers"]),
  "abduction-debout": ABDUCTION,
  "equilibre-unipodal": t(["hanches"], ["mollets"]),
  "bonds-escalier": t(["quadriceps", "fessiers"], ["mollets"]),
  "burpees": t(["quadriceps", "pectoraux"], ["epaules", "abdos", "fessiers"]),
  "saut-etoile": t(["quadriceps", "fessiers"], ["mollets", "hanches"]),
  "saut-groupe": t(["quadriceps", "fessiers"], ["mollets", "abdos"]),
  // Haut du corps
  "pompes-diamant": t(["bras", "pectoraux"], ["epaules"]),
  "pompes-genoux": DEVELOPPE,
  "pompes-explosives": DEVELOPPE,
  "pompes": POMPES,
  "dips-chaise": t(["bras"], ["epaules", "pectoraux"]),
  "tirage-elastique": TIRAGE,
};

/**
 * Ce qui ne compte pas : échauffement, mobilité, étirements, retour au calme.
 * Racines (le côté est retiré avant) ; tout ce qui commence par « etirement- » aussi.
 */
export const NE_COMPTE_PAS = new Set<string>([
  "chat-vache", "torsion-assise", "ouvertures-thoraciques", "balances-jambes-lateraux", "balances-jambes",
  "genou-au-mur", "posture-enfant", "cobra", "lombaires", "respiration", "jumping-jacks", "montees-genoux",
  "talon-fesses", "pas-chasses", "corde-a-sauter", "footing-sur-place", "marche-pointes", "cercles-epaules-arriere",
  "cercles-epaules", "rotations-tronc", "ouvertures-hanches", "rotations-cervicales", "cercles-chevilles",
  // Mobilité (19/12/2026) ; ses étirements commencent par « etirement- ».
  "90-90", "cercles-hanche-quatre-pattes", "rotation-assis-talons", "squat-profond-tenu", "glisses-au-mur",
]);

const racine = (id: string) => id.replace(/-(gauche|droite?)$/, "");

/** Le travail d'un mouvement (null : il ne compte pas, ou il est inconnu). */
export function travailDe(id: string | null | undefined): Travail | null {
  if (!id) return null;
  const r = racine(id);
  if (/^etirement-/.test(r) || NE_COMPTE_PAS.has(r)) return null;
  return TRAVAIL[id] ?? TRAVAIL[r] ?? null;
}

export type ScoreMuscles = Record<Zone, number>;
const vide = (): ScoreMuscles => Object.fromEntries(ZONES.map((z) => [z, 0])) as ScoreMuscles;

/** Le score de chaque zone : une série compte 1 pour les zones principales, ½ pour celles qui aident. */
export function scoreMuscles(items: { mouvement: string | null | undefined; series: number }[]): ScoreMuscles {
  const s = vide();
  for (const it of items) {
    const tr = travailDe(it.mouvement);
    const n = Number(it.series);
    if (!tr || !(n > 0)) continue;
    // Une zone à la fois principale et d'aide ne compte qu'une fois (la principale).
    for (const z of tr.principal) s[z] += n;
    for (const z of tr.aide) if (!tr.principal.includes(z)) s[z] += n / 2;
  }
  return s;
}

/** Mode salle (sessions.salle.series) : chaque série faite compte 1. */
export function depuisSalle(series: { mouvement?: string | null }[] | null | undefined): ScoreMuscles {
  return scoreMuscles((Array.isArray(series) ? series : []).map((x) => ({ mouvement: x?.mouvement ?? null, series: 1 })));
}

/**
 * Renfo (sessions.timer_sequence) : chaque étape de travail (« work ») compte 1.
 * `resoudre` rend l'identifiant du mouvement d'après l'intitulé : dans l'app
 * mouvementPour(label, cue, type)?.id ; sur le site resoudreLabel(label, type)?.id.
 */
export function depuisChrono(
  etapes: { type?: string; label?: string; cue?: string | null }[] | null | undefined,
  resoudre: (label: string, cue: string | null, type: string) => string | null | undefined,
): ScoreMuscles {
  const items: { mouvement: string | null; series: number }[] = [];
  for (const e of Array.isArray(etapes) ? etapes : []) {
    if (!e || e.type !== "work" || !e.label) continue;
    items.push({ mouvement: resoudre(e.label, e.cue ?? null, e.type) ?? null, series: 1 });
  }
  return scoreMuscles(items);
}

/** Quelque chose à montrer ? */
export const aDesMuscles = (s: ScoreMuscles) => ZONES.some((z) => s[z] > 0);

/** De 0 (rien) à 4 (ce qui a le plus travaillé), par rapport à la zone la plus travaillée de la séance. */
export function niveauxMuscles(s: ScoreMuscles): Record<Zone, 0 | 1 | 2 | 3 | 4> {
  const max = Math.max(0, ...ZONES.map((z) => s[z]));
  return Object.fromEntries(ZONES.map((z) => {
    const v = s[z];
    if (!(v > 0) || !(max > 0)) return [z, 0];
    return [z, Math.min(4, Math.max(1, Math.ceil((v / max) * 4 - 1e-9)))];
  })) as Record<Zone, 0 | 1 | 2 | 3 | 4>;
}

// Le groupe nominal de chaque zone, pour la phrase.
const DANS_PHRASE: Record<Zone, string> = {
  epaules: "les épaules", pectoraux: "la poitrine", dos: "le dos", bras: "les bras",
  abdos: "les abdos", obliques: "les côtés du ventre", lombaires: "le bas du dos", fessiers: "les fessiers",
  quadriceps: "l'avant des cuisses", ischios: "l'arrière des cuisses", hanches: "les hanches", mollets: "les mollets",
};

/** « Surtout les cuisses (avant et arrière) et les fessiers. » — les 2 ou 3 zones qui ont le plus travaillé. */
export function phraseMuscles(s: ScoreMuscles): string {
  const max = Math.max(0, ...ZONES.map((z) => s[z]));
  if (!(max > 0)) return "";
  const forts = ZONES.filter((z) => s[z] >= max * 0.6).sort((a, b) => s[b] - s[a] || ZONES.indexOf(a) - ZONES.indexOf(b));
  const morceaux: string[] = [];
  const pris = new Set<Zone>();
  for (const z of forts) {
    if (morceaux.length >= 3 || pris.has(z)) continue;
    if ((z === "quadriceps" || z === "ischios") && forts.includes("quadriceps") && forts.includes("ischios")) {
      morceaux.push("les cuisses (avant et arrière)");
      pris.add("quadriceps"); pris.add("ischios");
    } else if ((z === "abdos" || z === "obliques") && forts.includes("abdos") && forts.includes("obliques")) {
      morceaux.push("tout le ventre");
      pris.add("abdos"); pris.add("obliques");
    } else {
      morceaux.push(DANS_PHRASE[z]);
      pris.add(z);
    }
  }
  const nbTravail = ZONES.filter((z) => s[z] > 0).length;
  const liste = morceaux.length === 1 ? morceaux[0] : `${morceaux.slice(0, -1).join(", ")} et ${morceaux[morceaux.length - 1]}`;
  // Tout le corps a travaillé à peu près pareil : on le dit.
  if (forts.length >= 6) return `Un peu tout le corps, surtout ${liste}.`;
  return `${nbTravail === forts.length && morceaux.length === 1 ? "Seulement" : "Surtout"} ${liste}.`;
}
