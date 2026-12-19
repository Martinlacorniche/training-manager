// ─────────────────────────────────────────────────────────────────────────
// Le module Mobilité (19/12/2026). Pur, sans import : copie identique dans
// supabase/functions/_shared/mobilite.ts (garder les deux pareilles).
//
// Ce que dit la recherche (notes de Martin, 19/12) : s'étirer fait gagner de
// l'amplitude, pas moins de blessures ni plus de performance. La dose utile :
// ~2 min par zone et par séance, 10 min par zone et par semaine, sur 3 à 5
// jours. Au-delà, plus rien ne se gagne. Effet en 4 à 6 semaines.
//
// • composer() : une séance de 8 à 15 min, 3 à 6 zones selon le sport.
//   Les variantes tournent d'une semaine à l'autre.
// • souplesseDe() : les minutes assouplies par zone de la carte du corps.
// ─────────────────────────────────────────────────────────────────────────

export type Focus = "course" | "velo" | "tri" | "complete";
export const NOM_FOCUS: Record<Focus, string> = { course: "Course", velo: "Vélo", tri: "Triathlon", complete: "Complète" };

export type ZoneMobilite = "cheville" | "avant_hanche" | "ischios" | "fessiers" | "adducteurs" | "haut_dos" | "epaules";

/** Les zones de chaque séance toute faite, par ordre d'importance (on prend les premières). */
export const ZONES_DE: Record<Focus, ZoneMobilite[]> = {
  course: ["cheville", "avant_hanche", "ischios", "fessiers", "adducteurs", "haut_dos"],
  velo: ["avant_hanche", "ischios", "haut_dos", "fessiers", "adducteurs", "cheville"],
  tri: ["avant_hanche", "ischios", "haut_dos", "epaules", "cheville", "fessiers"],
  complete: ["avant_hanche", "ischios", "cheville", "fessiers", "haut_dos", "adducteurs"],
};

// Un mouvement : libellé du chrono (reconnu par mouvementPour), durée, consigne.
// cotes : le libellé est suivi de « GAUCHE » puis « DROITE », la durée vaut par côté.
type Mvt = { label: string; s: number; cue: string; cotes?: boolean; nom: string };
const m = (label: string, nom: string, s: number, cue: string, cotes = false): Mvt => ({ label, nom, s, cue, cotes });

/** Pour chaque zone, 2 ou 3 variantes d'environ 2 minutes. */
export const VARIANTES: Record<ZoneMobilite, Mvt[][]> = {
  cheville: [
    [m("GENOU AU MUR", "Genou au mur", 60, "Face au mur, avance le genou vers le mur, talon au sol.", true)],
    [m("ÉTIREMENT MOLLETS", "Étirement mollets", 30, "Mains au mur, jambe arrière tendue, talon au sol.", true),
     m("ÉTIREMENT MOLLET GENOU PLIÉ", "Mollet genou plié", 30, "Même position, plie le genou arrière, talon au sol.", true)],
    [m("SQUAT PROFOND TENU", "Squat profond", 90, "Descends tout en bas, talons au sol, coudes entre les genoux.")],
  ],
  avant_hanche: [
    [m("ÉTIREMENT PSOAS", "Étirement psoas", 60, "Genou au sol, avance le bassin, fesses serrées.", true)],
    [m("ÉTIREMENT DU CANAPÉ", "Étirement du canapé", 60, "Genou contre le canapé, pied en l'air, redresse le buste.", true)],
    [m("ÉTIREMENT QUADRICEPS", "Étirement quadriceps", 30, "Debout, attrape ton pied, genoux serrés.", true),
     m("ÉTIREMENT PSOAS", "Étirement psoas", 30, "Genou au sol, avance le bassin, fesses serrées.", true)],
  ],
  ischios: [
    [m("ÉTIREMENT ISCHIOS", "Étirement ischios", 60, "Jambe tendue devant, dos droit, penche-toi depuis les hanches.", true)],
    [m("ÉTIREMENT ISCHIOS", "Étirement ischios", 45, "Jambe tendue devant, dos droit, penche-toi depuis les hanches.", true),
     m("POSTURE DE L'ENFANT", "Posture de l'enfant", 30, "Assis sur les talons, bras devant, laisse-toi descendre.")],
  ],
  fessiers: [
    [m("ÉTIREMENT FIGURE 4", "Étirement figure 4", 60, "Sur le dos, cheville sur le genou, tire la cuisse vers toi.", true)],
    [m("90/90", "90/90", 60, "Assis, deux jambes pliées en angle droit, penche-toi sur celle de devant.", true)],
    [m("CERCLES DE HANCHE À QUATRE PATTES", "Cercles de hanche", 40, "À quatre pattes, ton genou dessine un grand cercle, lentement.", true),
     m("OUVERTURES DE HANCHES", "Ouvertures de hanches", 40, "Debout, grands cercles avec le genou vers l'extérieur.")],
  ],
  adducteurs: [
    [m("PAPILLON", "Papillon", 90, "Assis, plantes des pieds collées, laisse descendre les genoux.")],
    [m("SQUAT PROFOND TENU", "Squat profond", 90, "Descends tout en bas, talons au sol, coudes entre les genoux.")],
  ],
  haut_dos: [
    [m("OUVERTURES THORACIQUES", "Ouvertures thoraciques", 60, "Couché sur le côté, genoux pliés, ouvre le bras du haut. Change à la moitié."),
     m("CHAT-VACHE", "Chat-vache", 45, "À quatre pattes, creuse le dos puis arrondis-le, lentement.")],
    [m("ROTATION ASSIS SUR LES TALONS", "Rotation assis sur les talons", 45, "Assis sur les talons, main derrière la tête, ouvre le coude vers le plafond.", true),
     m("CHAT-VACHE", "Chat-vache", 30, "À quatre pattes, creuse le dos puis arrondis-le, lentement.")],
    [m("ÉTIREMENT DU DOS SUR UN BANC", "Étirement du dos sur un banc", 60, "À genoux, coudes sur un banc, laisse descendre la poitrine."),
     m("ROTATION ASSIS SUR LES TALONS", "Rotation assis sur les talons", 30, "Assis sur les talons, main derrière la tête, ouvre le coude vers le plafond.", true)],
  ],
  epaules: [
    [m("GLISSÉS AU MUR", "Glissés au mur", 60, "Dos au mur, bras en W, monte-les en glissant contre le mur."),
     m("CERCLES ÉPAULES", "Cercles d'épaules", 30, "Grands cercles lents vers l'arrière.")],
    [m("ÉTIREMENT DU DOS SUR UN BANC", "Étirement du dos sur un banc", 60, "À genoux, coudes sur un banc, laisse descendre la poitrine."),
     m("ÉTIREMENT PECTORAUX", "Étirement pectoraux", 30, "Avant-bras contre un mur, tourne doucement le buste.", true)],
  ],
};

export const TRANSITION = 10;   // s pour s'installer entre deux zones

export type EtapeChrono = { id: string; type: "work" | "rest"; label: string; duration: number; cue?: string };

/** Le sport qui domine les 4 dernières semaines (heures par sport) → la séance qui va. */
export function focusDepuisSports(heures: Record<string, number>): Focus {
  const h = (s: string) => heures[s] ?? 0;
  const course = h("Run") + h("Trail"), velo = h("Vélo"), nat = h("Natation");
  const total = course + velo + nat;
  if (!(total > 0)) return "complete";
  if (nat > 0.1 * total || (course > 0.25 * total && velo > 0.25 * total)) return "tri";
  if (velo >= 0.6 * total) return "velo";
  if (course >= 0.6 * total) return "course";
  return "complete";
}

/** Le numéro de la semaine (lundi), pour faire tourner les variantes. */
export function numeroSemaine(date: string): number {
  const t = Date.parse(`${date}T12:00:00Z`);
  return Number.isFinite(t) ? Math.floor((t / 86_400_000 + 3) / 7) : 0;
}

const dureeMvt = (x: Mvt) => x.s * (x.cotes ? 2 : 1);
const dureeTexte = (s: number) => (s % 60 === 0 ? `${s / 60}'` : s > 60 ? `${Math.floor(s / 60)}'${String(s % 60).padStart(2, "0")}` : `${s}"`);

/** Une séance de mobilité : le chrono et la fiche. minutes : la durée voulue (8 à 15). */
export function composer(focus: Focus, minutes: number, semaine = 0, ts = Date.now()): { titre: string; texte: string; chrono: EtapeChrono[]; secondes: number } {
  const voulu = Math.min(15, Math.max(8, Math.round(minutes || 10)));
  const zones: ZoneMobilite[] = [];
  let total = 0;
  for (const z of ZONES_DE[focus]) {
    const vs = VARIANTES[z];
    const v = vs[(semaine + zones.length) % vs.length];
    const d = v.reduce((a, x) => a + dureeMvt(x), 0) + (zones.length ? TRANSITION : 0);
    if (zones.length >= 3 && total + d > voulu * 60 + 45) break;
    zones.push(z);
    total += d;
  }
  const chrono: EtapeChrono[] = [];
  const lignes: string[] = [];
  const vus = new Set<string>();
  zones.forEach((z, k) => {
    const vs = VARIANTES[z];
    const v = vs[(semaine + k) % vs.length];
    if (k > 0) chrono.push({ id: "", type: "rest", label: "INSTALLE-TOI", duration: TRANSITION });
    for (const x of v) {
      const cotes = x.cotes ? [" GAUCHE", " DROITE"] : [""];
      for (const c of cotes) chrono.push({ id: "", type: "work", label: `${x.label}${c}`, duration: x.s, cue: x.cue });
      const ligne = `${x.nom} ${dureeTexte(x.s)}${x.cotes ? " de chaque côté" : ""}`;
      if (!vus.has(ligne)) { vus.add(ligne); lignes.push(ligne); }
    }
  });
  chrono.forEach((e, i) => { e.id = `mob_${i}_${ts}`; });
  const secondes = chrono.reduce((a, e) => a + e.duration, 0);
  const min = Math.round(secondes / 60);
  return {
    titre: `Mobilité ${NOM_FOCUS[focus].toLowerCase()}`,
    texte: `${min}' tout doux, sans forcer :\n${lignes.join("\n")}`,
    chrono,
    secondes,
  };
}

// ─── La carte de la souplesse ───
// Les zones de la carte du corps (lib/muscles.ts) qu'assouplit chaque mouvement.
type ZoneCarte = "epaules" | "pectoraux" | "dos" | "bras" | "abdos" | "obliques" | "lombaires" | "fessiers" | "quadriceps" | "ischios" | "hanches" | "mollets";
const SOUPLE: [RegExp, ZoneCarte[]][] = [
  [/genou au mur|mollet|cheville/, ["mollets"]],
  [/squat profond/, ["hanches", "mollets"]],
  [/psoas|canape/, ["hanches", "quadriceps"]],
  [/quadriceps/, ["quadriceps"]],
  [/ischio/, ["ischios"]],
  [/figure 4|90\/90|cercles de hanche|ouvertures? de hanche/, ["fessiers", "hanches"]],
  [/papillon|adducteur/, ["hanches"]],
  [/thoraciques?|rotation assis|rotations? du tronc|chat-?vache/, ["dos", "obliques"]],
  [/enfant|lombaire/, ["lombaires", "dos"]],
  [/dos sur un banc|dorsal/, ["dos", "epaules"]],
  [/glisses au mur|cercles? (d')?epaules|pectoraux/, ["epaules", "pectoraux"]],
  [/triceps/, ["bras"]],
  [/cobra/, ["abdos"]],
];
const sansAccent = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Les zones qu'assouplit une étape du chrono (d'après son libellé). */
export function zonesSouples(label: string | null | undefined): ZoneCarte[] {
  const l = sansAccent(label ?? "");
  for (const [re, z] of SOUPLE) if (re.test(l)) return z;
  return [];
}

/** Les secondes assouplies par zone, sur des étapes faites (type « work » seulement). */
export function souplesseDe(etapes: { type?: string | null; label?: string | null; duration?: number | null; secondes?: number | null }[]): Partial<Record<ZoneCarte, number>> {
  const out: Partial<Record<ZoneCarte, number>> = {};
  for (const e of etapes) {
    if (e.type && e.type !== "work") continue;
    const s = Number(e.secondes ?? e.duration) || 0;
    if (!(s > 0)) continue;
    for (const z of zonesSouples(e.label)) out[z] = (out[z] ?? 0) + s;
  }
  return out;
}

export const DOSE_SEMAINE = 600;   // 10 min par zone et par semaine

/** Le niveau 0-4 d'une zone d'après ses secondes de la semaine (4 = 10 min atteintes). */
export const niveauSouplesse = (s: number): 0 | 1 | 2 | 3 | 4 =>
  !(s > 0) ? 0 : s >= DOSE_SEMAINE ? 4 : s >= DOSE_SEMAINE / 2 ? 3 : s >= DOSE_SEMAINE / 4 ? 2 : 1;
