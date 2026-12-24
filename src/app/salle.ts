// Fichier partagé app ↔ site : copie de App-Coach/lib/salle.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// Mode salle (09/12/2026) — les calculs de force, sans écran ni réseau.
// Copie identique côté serveur : supabase/functions/_shared/salle.ts (un test
// vérifie que les deux fichiers sont les mêmes). Le site en a une copie aussi.
//
// La « force » d'un athlète sur un mouvement = sa charge maximale estimée pour
// UNE répétition (1RM). On ne la teste jamais : on la déduit des séries faites.
// Le coach écrit « 4 × 5, lourd mais propre » ; l'app traduit en kilos :
//   charge = force × % (répétitions + réserve), arrondie aux disques.
// Une série faite au-dessus de ce qu'annonce la force la fait monter ;
// elle ne baisse jamais toute seule (une mauvaise série un jour de fatigue).
// ─────────────────────────────────────────────────────────────────────────

// % de la charge max selon le nombre de répétitions max (table usuelle en salle).
const TABLE: [number, number][] = [
  [1, 100], [2, 95], [3, 93], [4, 90], [5, 87], [6, 85], [7, 83], [8, 80],
  [9, 77], [10, 75], [11, 72], [12, 70], [15, 65], [20, 60], [30, 50],
];

/** % de la force pour un nombre de répétitions max (interpolé, borné 1-30). */
export function pourcentPourReps(repsMax: number): number {
  const r = Math.max(1, Math.min(30, repsMax));
  for (let i = 1; i < TABLE.length; i++) {
    const [r0, p0] = TABLE[i - 1], [r1, p1] = TABLE[i];
    if (r <= r1) return p0 + ((p1 - p0) * (r - r0)) / (r1 - r0);
  }
  return TABLE[TABLE.length - 1][1];
}

/** Au-delà de 12 répétitions max, l'estimation ne vaut plus rien : on ne s'en sert pas pour monter la force. */
export const REPS_FIABLES = 12;

/** Force (1RM) estimée d'après une série : kg × reps, en en gardant `reserve` sous le pied. */
export function forceEstimee(kg: number, reps: number, reserve = 0): number {
  if (!(kg > 0) || !(reps > 0)) return 0;
  return kg / (pourcentPourReps(reps + Math.max(0, reserve)) / 100);
}

/** Arrondi aux disques : vers le bas, au pas donné (2,5 kg par défaut). */
export const arrondiDisques = (kg: number, pas = 2.5) => Math.max(0, Math.floor(kg / pas + 1e-9) * pas);

/** Charge visée pour une série : reps à faire, en gardant `reserve`. */
export function chargeVisee(force: number, reps: number, reserve: number, pas = 2.5): number {
  return arrondiDisques((force * pourcentPourReps(reps + Math.max(0, reserve))) / 100, pas);
}

/** La réserve (répétitions gardées sous le pied) que veut dire la consigne du coach. */
export function reserveDepuisTexte(texte: string, reps: number): number {
  const t = sansAccent(texte);
  // « tu pourrais en faire 8 » (pour 6 demandées) → 2
  const pourrait = t.match(/pourrais?\s+en\s+faire\s+(\d+)/);
  if (pourrait) return Math.max(0, Number(pourrait[1]) - reps);
  // « en garder 2 », « 2 en reserve », « il doit t'en rester 2 »
  const garde = t.match(/en\s+garder\s+(\d+)|(\d+)\s+en\s+reserve|rester\s+(\d+)/);
  if (garde) return Number(garde[1] ?? garde[2] ?? garde[3]);
  if (/a\s+fond|echec|max(imum)?\b/.test(t)) return 0;
  if (/derniere\s+(repetition|rep)\s+dure|lourd\b/.test(t)) return 1;
  return 2;
}

export const sansAccent = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// ─── Une ligne de consigne → un exercice ──────────────────────────────────
export type ExerciceSalle = {
  /** L'intitulé tel qu'écrit par le coach, avant les deux-points. */
  nom: string;
  series: number;
  /** Répétitions par série (« 3-4 » → 3 : on vise le bas de la fourchette). */
  reps: number;
  parJambe: boolean;
  reserve: number;
  /** Charge écrite à la main dans la consigne (« → 80 kg »), s'il y en a une. */
  kgEcrit: number | null;
  /** Récup entre les séries, en secondes. */
  recup: number;
  /** Au poids du corps (18/12/2026 : releveurs du pied, équilibre) : pas de kilos, pas de petit test. */
  sansCharge: boolean;
  /** « 3 × 30" » : des secondes, pas des répétitions. */
  secondes: boolean;
};

/** Un exercice au poids du corps, d'après son intitulé et sa consigne. */
export const auPoidsDuCorps = (texte: string) => /poids du corps|sans (machine|charge|poids)|au mur|pied nu|equilibre|gainage|planche/.test(sansAccent(texte));

// « Nom : séries × répétitions, consigne ». La charge peut venir devant (« 80 kg, 4 × 5 ») ;
// une fourchette (« 3-4 × 8-10 ») se lit par le bas.
const KG = "\\d+(?:[.,]\\d+)?(?:\\s*-\\s*\\d+(?:[.,]\\d+)?)?\\s*kg";
const LIGNE = new RegExp(`^\\s*[-•]?\\s*([^:]{2,80}?)\\s*:\\s*(${KG}\\s*[,;·-]?\\s*)?(\\d{1,2})(?:\\s*-\\s*\\d{1,2})?\\s*[x×]\\s*(\\d{1,3})(?:\\s*-\\s*\\d{1,3})?(.*)$`, "i");
/** « 1'30 », « 2 min », « 45" », « 120 s » après le ×, en secondes ; null : ce sont des répétitions. */
function dureeSerie(n: number, reste: string): number | null {
  const min = reste.match(/^\s*(?:'(?!')|min(?:utes?)?\b|mn\b|min(?=\d))\s?(\d{2}(?!\d))?/i);
  if (min) return n * 60 + Number(min[1] ?? 0);
  return /^\s*("|''|s\b|sec)/i.test(reste) ? n : null;
}

/**
 * La charge du premier essai d'un exercice jamais fait (15/12/2026) : douce, pour
 * démarrer sans risque (avant : 0 kg, « 5 × 0 » incompris). Par famille de machine.
 */
export function chargeDouce(id: string): number {
  const t = sansAccent(id);
  if (/presse|hack/.test(t) && !/mollet/.test(t)) return 40;
  if (/mollet/.test(t)) return 30;
  if (/squat|souleve|hip-thrust|machine-fessiers|rowing|developpe|tirage|chest|smith/.test(t)) return 20;
  if (/haltere|elevation|biceps|triceps|oiseau|frontale/.test(t)) return 5;
  if (/curl|extension|abduct|adduct|machine|poulie|pec-deck/.test(t)) return 15;
  return 10;
}

/**
 * L'échauffement général écrit dans la séance (15/12/2026), avant le premier exercice :
 * « Échauffement : 5' vélo ou rameur + 2 séries légères de chaque mouvement » → « 5' vélo ou rameur ».
 * Les séries légères de chaque mouvement, l'app les propose déjà avant chaque exercice.
 */
export function echauffementGeneral(texte: string | null | undefined): string | null {
  for (const ligne of (texte ?? "").split(/\r?\n/)) {
    const m = ligne.match(/^\s*[-•]?\s*[ÉéEe]chauffement\s*:\s*(.+)$/);
    if (!m) continue;
    const general = m[1].split(/\s\+\s/)[0].trim();
    if (general && !/serie|mouvement|exercice/i.test(sansAccent(general))) return general;
  }
  return null;
}

/** Lit les consignes de salle, une ligne par exercice (« Presse à cuisses : 4 × 5, lourd mais propre »). */
export function lireSeanceSalle(texte: string | null | undefined): ExerciceSalle[] {
  if (!texte) return [];
  const out: ExerciceSalle[] = [];
  const recupGlobale = lireRecup(texte);
  for (const brute of texte.split(/\r?\n/)) {
    const ligne = brute.replace(/[′’]/g, "'").replace(/[″”“]/g, '"');   // les guillemets du téléphone
    const m = ligne.match(LIGNE);
    if (!m) continue;
    const nom = m[1].trim();
    if (/^echauffement/.test(sansAccent(nom))) continue;
    const series = Number(m[3]), reste = m[5] ?? "";
    const duree = dureeSerie(Number(m[4]), reste);
    const reps = duree ?? Number(m[4]);
    if (!series || !reps) continue;
    const kg = `${m[2] ?? ""} ${reste}`.match(/(\d+(?:[.,]\d+)?)(?:\s*-\s*\d+(?:[.,]\d+)?)?\s*kg/i);
    const reserve = reserveDepuisTexte(reste, reps);
    out.push({
      nom, series, reps,
      parJambe: /par\s+(jambe|cote|pied)/i.test(sansAccent(reste)),
      reserve,
      kgEcrit: kg ? Number(kg[1].replace(",", ".")) : null,
      recup: reserve <= 1 || reps <= 6 ? recupGlobale.lourd : recupGlobale.leger,
      sansCharge: !kg && auPoidsDuCorps(`${nom} ${reste}`),
      secondes: duree != null,
    });
  }
  return out;
}

/** « 2 à 3' de récup » → 150 s ; défaut 150 s pour le lourd, 90 s sinon. */
function lireRecup(texte: string): { lourd: number; leger: number } {
  const t = sansAccent(texte);
  const m = t.match(/(\d)\s*(?:a|-)\s*(\d)\s*'\s*de\s*recup/);
  const lourd = m ? Math.round(((Number(m[1]) + Number(m[2])) / 2) * 60) : 150;
  return { lourd, leger: 90 };
}

// ─── Les séries faites ────────────────────────────────────────────────────
export type SerieFaite = {
  /** Identifiant du mouvement dans le catalogue (lib/mouvements), ex. « presse-cuisses ». */
  mouvement: string;
  nom: string;
  kg: number;
  reps: number;
  /** Ce que demandait la séance (pour comparer). */
  kgPrevu: number | null;
  repsPrevu: number;
  reserve: number;
  /** Horodatage de fin de série (ms). */
  fin: number;
  /** Exercice ajouté par l'athlète en cours de séance (18/12/2026) : hors de la dose du coach. */
  ajout?: boolean;
};

export type SeanceSalle = {
  version: 1;
  debut: number;
  fin: number;
  series: SerieFaite[];
  fcMoy: number | null;
  fcMax: number | null;
  /** La courbe du cœur de la ceinture : un bpm moyen toutes les 5 s depuis le début (0 = pas de mesure). */
  fc?: number[];
};

/** Nouvelle force par mouvement d'après les séries faites : seulement celles qui montent. */
export function forcesMontees(
  avant: Record<string, number>,
  series: SerieFaite[],
): { mouvement: string; avant: number | null; apres: number }[] {
  const meilleure: Record<string, number> = {};
  for (const s of series) {
    if (!s.mouvement || !(s.kg > 0) || !(s.reps > 0) || s.reps + s.reserve > REPS_FIABLES) continue;
    const f = forceEstimee(s.kg, s.reps, s.reserve);
    if (f > (meilleure[s.mouvement] ?? 0)) meilleure[s.mouvement] = f;
  }
  const out: { mouvement: string; avant: number | null; apres: number }[] = [];
  for (const [m, f] of Object.entries(meilleure)) {
    const a = avant[m] ?? null;
    const arrondi = Math.round(f * 2) / 2;
    if (a == null || arrondi > a) out.push({ mouvement: m, avant: a, apres: arrondi });
  }
  return out;
}

/** Tonnage (kg × reps, toutes séries) et intensité moyenne (% de la force du moment). */
export function resumeSalle(series: SerieFaite[], forces: Record<string, number>): { tonnage: number; intensite: number | null; nbSeries: number } {
  let tonnage = 0, somme = 0, n = 0;
  for (const s of series) {
    tonnage += s.kg * s.reps;
    const f = forces[s.mouvement];
    if (f > 0) { somme += (s.kg / f) * 100; n++; }
  }
  return { tonnage: Math.round(tonnage), intensite: n ? Math.round(somme / n) : null, nbSeries: series.length };
}
