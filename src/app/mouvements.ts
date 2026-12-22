// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// La bibliothèque des mouvements : le catalogue. Le moteur et les types sont
// dans lib/mouvements/base.ts ; chaque famille dans son fichier. L'ordre compte :
// le premier mouvement qui reconnaît l'intitulé gagne (les plus précis d'abord).
// ─────────────────────────────────────────────────────────────────────────
import { type Mouvement, type Pose, sansAccent, decale } from "./mouvements/base";
export * from "./mouvements/base";
import { GAINAGE } from "./mouvements/gainage";
import { JAMBES } from "./mouvements/jambes";
import { HAUT } from "./mouvements/haut";
import { ECHAUFFEMENT } from "./mouvements/echauffement";
import { SALLE } from "./mouvements/salle";
import { MACHINES } from "./mouvements/machines";
import { HALTERES } from "./mouvements/halteres";
import { RENFO } from "./mouvements/renfo";
import { MOBILITE } from "./mouvements/mobilite";

// ── Gainage inversé (planche inversée), jambe gauche qui se lève ──────────
// Face au ciel, appui sur les mains (bras tendus sous les épaules) et les
// talons, le corps en ligne des épaules aux chevilles.
const inverseBase: Pose = {
  tete: [32, 53], epaule: [45, 58], hanche: [100, 79],
  coudeD: [44, 84], mainD: [42, 109], genouD: [134, 91], chevilleD: [168, 104], piedD: [176, 96],
  coudeG: [48, 84], mainG: [47, 109], genouG: [137, 87], chevilleG: [172, 100], piedG: [180, 92],
};
// La jambe gauche montée d'environ 40° (tendue, pied pointé vers le ciel).
const inverseJambeG: Pose = { ...inverseBase, genouG: [138, 65], chevilleG: [168, 54], piedG: [176, 47] };
const inverseJambeD: Pose = { ...inverseBase, genouD: [136, 64], chevilleD: [166, 53], piedD: [174, 46] };

// ── Pont fessier ──────────────────────────────────────────────────────────
// Sur le dos, bras au sol le long du corps, genoux pliés, pieds à plat ; le
// bassin monte jusqu'à aligner épaules, hanches et genoux.
const pontBas: Pose = {
  tete: [30, 101], epaule: [48, 104], hanche: [100, 104],
  coudeD: [70, 107], mainD: [92, 108], genouD: [131, 78], chevilleD: [148, 104], piedD: [161, 108],
  coudeG: [72, 106], mainG: [94, 107], genouG: [134, 76], chevilleG: [152, 103], piedG: [165, 107],
};
const pontHaut: Pose = { ...pontBas, hanche: [102, 80], genouD: [146, 72], genouG: [150, 70] };   // tibias verticaux
// Sur une jambe : l'autre tendue dans le prolongement de la cuisse.
const pontUniG = (haut: boolean): Pose => haut
  ? { ...pontHaut, genouD: [140, 73], chevilleD: [172, 66], piedD: [178, 60] }
  : { ...pontBas, genouD: [128, 91], chevilleD: [156, 86], piedD: [162, 80] };
const pontUniD = (haut: boolean): Pose => haut
  ? { ...pontHaut, genouG: [142, 72], chevilleG: [174, 65], piedG: [180, 59] }
  : { ...pontBas, genouG: [130, 89], chevilleG: [158, 84], piedG: [164, 78] };
const estPont = (l: string) => /\bpont\b|glute bridge|releve (de )?bassin/.test(sansAccent(l)) && !/invers/.test(sansAccent(l));

const DE_BASE: Mouvement[] = [
  {
    id: "pont-fessier-gauche", nom: "Pont fessier, jambe gauche",
    reconnait: (l) => estPont(l) && /gauche/.test(sansAccent(l)),
    poses: [pontUniG(false), pontUniG(true)],
    sequence: [[0, 0, 500], [1, 900, 700], [0, 900, 0]],
    travail: "jambeG",
  },
  {
    id: "pont-fessier-droite", nom: "Pont fessier, jambe droite",
    reconnait: (l) => estPont(l) && /droit/.test(sansAccent(l)),
    poses: [pontUniD(false), pontUniD(true)],
    sequence: [[0, 0, 500], [1, 900, 700], [0, 900, 0]],
    travail: "jambeD",
  },
  {
    id: "pont-fessier", nom: "Pont fessier",
    reconnait: estPont,
    poses: [pontBas, pontHaut],
    sequence: [[0, 0, 500], [1, 900, 700], [0, 900, 0]],
  },
  {
    id: "gainage-inverse-jambe-gauche", nom: "Gainage inversé, jambe gauche",
    reconnait: (l) => /(gainage|planche|pont) invers/.test(sansAccent(l)) && /gauche/.test(sansAccent(l)),
    poses: [inverseBase, inverseJambeG],
    sequence: [[0, 0, 700], [1, 900, 700], [0, 900, 0]],
    travail: "jambeG",
  },
  {
    id: "gainage-inverse-jambe-droite", nom: "Gainage inversé, jambe droite",
    reconnait: (l) => /(gainage|planche|pont) invers/.test(sansAccent(l)) && /droit/.test(sansAccent(l)),
    poses: [inverseBase, inverseJambeD],
    sequence: [[0, 0, 700], [1, 900, 700], [0, 900, 0]],
    travail: "jambeD",
  },
  {
    id: "gainage-inverse", nom: "Gainage inversé",
    reconnait: (l) => /(gainage|planche|pont) invers/.test(sansAccent(l)),
    // Tenu : le bassin respire à peine, pour qu'on voie que la position se garde.
    poses: [inverseBase, { ...inverseBase, hanche: [100, 77], genouD: [134, 90], genouG: [136, 89] }],
    sequence: [[0, 0, 400], [1, 1200, 400], [0, 1200, 0]],
  },
];

// Vus de face : sur le côté (buste large) ou de dos/de dessus (pas d'yeux).
const SUR_LE_COTE = /^(gainage-lateral|trois-pointes-lateral|coquillage|abduction-couche|copenhague)/;
const SANS_REGARD = /^(fire-hydrant|y-t-w|gainage-ecart-jambes)/;
for (const m of [...GAINAGE, ...RENFO]) {
  if (SUR_LE_COTE.test(m.id)) m.cote = true;
  if (SANS_REGARD.test(m.id)) m.regard = false;
}

// Avec charge d'abord (« squat barre », « fentes haltères » avant « squat », « fentes »).
// La mobilité tôt : ses intitulés sont précis (« squat profond tenu » avant « squat »,
// « étirement mollet genou plié » avant « étirement mollets »).
export const MOUVEMENTS: Mouvement[] = [...DE_BASE, ...MOBILITE, ...MACHINES, ...SALLE, ...HALTERES, ...RENFO, ...GAINAGE, ...JAMBES, ...HAUT, ...ECHAUFFEMENT];

// Les familles, pour ranger la bibliothèque (l'ordre de reconnaissance reste celui de MOUVEMENTS).
const PONTS = DE_BASE.filter((m) => m.id.startsWith("pont"));
const INVERSES = DE_BASE.filter((m) => m.id.startsWith("gainage-inverse"));
const GENOU_MUR = RENFO.filter((m) => m.id.startsWith("genou-au-mur"));
export const FAMILLES: { nom: string; icone: string; liste: Mouvement[] }[] = [
  { nom: "Gainage & abdos", icone: "human", liste: [...GAINAGE, ...INVERSES] },
  { nom: "Jambes & fessiers", icone: "run", liste: [...JAMBES, ...PONTS] },
  { nom: "Haut du corps", icone: "arm-flex", liste: HAUT },
  { nom: "Renfo & mobilité", icone: "yoga", liste: RENFO.filter((m) => !GENOU_MUR.includes(m)) },
  { nom: "Haltères & kettlebell", icone: "dumbbell", liste: HALTERES },
  { nom: "Salle", icone: "weight-lifter", liste: SALLE },
  { nom: "Machines", icone: "cog", liste: MACHINES },
  { nom: "Échauffement & étirements", icone: "human-handsup", liste: ECHAUFFEMENT },
  { nom: "Mobilité", icone: "meditation", liste: [...MOBILITE, ...GENOU_MUR] },
];

// Allongés sur le dos (15/10, mode grossesse) : à éviter à partir de 24 SA (HAS 2019).
const SUR_LE_DOS = /^(pont-fessier|floor-press|etirement-figure-4|dead-bug|hollow-hold|crunch|releve-jambe|ciseaux|lombaires|rowing-inverse|developpe-couche|ecarte-couche|essuie-glace|pullover)/;
export const surLeDos = (m: Mouvement | null | undefined) => !!m && SUR_LE_DOS.test(m.id);

const trouve = (l: string) => MOUVEMENTS.find((m) => m.reconnait(l)) ?? null;
// La position que donne le conseil (« Couché sur le côté droit, … ») quand
// l'intitulé ne la dit pas (« ABDUCTION GAUCHE ») : on l'ajoute à l'intitulé.
const POSITION = /(?:couche|allonge)e?s? sur le (?:cote|dos|ventre)|sur le cote|a (?:4|quatre) pattes|quadrupedie|debout|au sol/;
export const mouvementPour = (label: string | null | undefined, conseil?: string | null, type?: string | null) => {
  if (!label) return null;
  // Retour au calme (05/11/2026) : « MOLLETS » y veut dire étirer les mollets, pas les travailler.
  if (type === "cooldown" && !/etir|stretch/.test(sansAccent(label))) { const m = trouve(`etirement ${label}`); if (m) return m; }
  const pos = conseil ? sansAccent(conseil).match(POSITION)?.[0] : null;
  if (pos && !POSITION.test(sansAccent(label))) { const m = trouve(`${label} ${pos}`); if (m) return m; }
  return trouve(label);
};

// ── L'œuf de Pâques (Martin, 30/09) ───────────────────────────────────────
// Hors de la liste : jamais dans le chrono ni la bibliothèque. Il n'apparaît
// qu'en touchant 5 fois le titre « Les mouvements ». Silhouette sobre : debout,
// mains sur les hanches, le bassin qui tourne. La blague est dans le nom.
// De face : jambes écartées, mains sur les hanches (coudes en dehors), le
// bassin qui décrit un cercle (gauche → bas → droite → haut).
const deFace = (hx: number, hy: number): Pose => ({
  tete: [100, 18], epaule: [100, 32], hanche: [hx, hy],
  coudeD: [80, 50], mainD: [hx - 9, hy - 3], genouD: [hx - 11, 90], chevilleD: [86, 108], piedD: [80, 110],
  coudeG: [120, 50], mainG: [hx + 9, hy - 3], genouG: [hx + 11, 90], chevilleG: [114, 108], piedG: [120, 110],
});
export const OEUF: Mouvement = {
  id: "helicobite", nom: "L'hélicobite 🚁", face: true,
  reconnait: () => false,
  poses: [deFace(90, 66), deFace(100, 71), deFace(110, 66), deFace(100, 61)],
  sequence: [[0, 0, 0], [1, 180, 0], [2, 180, 0], [3, 180, 0], [0, 180, 0]],
};

// ── Par défaut : un bonhomme debout qui sautille (30/09) ───────────────────
// Affiché dans le chrono tant que l'exercice n'a pas encore son dessin.
const pret: Pose = {
  tete: [100, 22], epaule: [100, 36], hanche: [100, 70],
  coudeD: [94, 54], mainD: [98, 68], genouD: [103, 89], chevilleD: [101, 108], piedD: [110, 110],
  coudeG: [106, 54], mainG: [104, 68], genouG: [99, 89], chevilleG: [98, 108], piedG: [107, 110],
};
const accroupi: Pose = { ...pret, tete: [101, 30], epaule: [100, 44], hanche: [97, 78], coudeD: [92, 62], mainD: [96, 74], coudeG: [104, 62], mainG: [102, 74], genouD: [107, 92], genouG: [104, 92] };
const enLAir: Pose = { ...decale(pret, 0, -9), coudeD: [89, 38], mainD: [85, 24], coudeG: [111, 38], mainG: [115, 24] };
export const SAUTILLE: Mouvement = {
  id: "sautille", nom: "Échauffement", reconnait: () => false,
  poses: [pret, accroupi, enLAir],
  sequence: [[0, 0, 150], [1, 220, 60], [2, 200, 80], [1, 220, 0], [0, 160, 0]],
};

// ── La récup (30/09) : penché, mains sur les cuisses, il souffle ───────────
// Pendant le repos, le grand bonhomme montre CE QU'ON FAIT (souffler) ; le
// mouvement suivant n'apparaît qu'en petit dans la carte « Suivant ».
const souffle: Pose = {
  tete: [127, 36], epaule: [116, 46], hanche: [96, 72],
  coudeD: [113, 62], mainD: [108, 77], genouD: [105, 90], chevilleD: [101, 108], piedD: [110, 110],
  coudeG: [116, 61], mainG: [111, 76], genouG: [101, 90], chevilleG: [97, 108], piedG: [106, 110],
};
const inspire: Pose = { ...souffle, tete: [125, 30], epaule: [115, 41], coudeD: [113, 59], coudeG: [116, 58] };
export const RECUP: Mouvement = {
  id: "recup", nom: "Récup", reconnait: () => false,
  poses: [souffle, inspire],
  sequence: [[0, 0, 300], [1, 1100, 200], [0, 1400, 0]],
};

// ── Le bonhomme qui berce (05/10) : de face, un bébé dans les bras, il se
// balance doucement. Hors de la liste, réservé à l'écran surprise.
const berce = (dx: number, dy: number): Pose => ({
  tete: [100 + dx * 0.6, 18], epaule: [100 + dx * 0.4, 32], hanche: [100, 68],
  coudeD: [83 + dx * 0.4, 52], mainD: [87 + dx * 0.4, 56 - dy], genouD: [96, 89], chevilleD: [94, 108], piedD: [88, 110],
  coudeG: [118 + dx * 0.4, 51], mainG: [113 + dx * 0.4, 52 + dy], genouG: [104, 89], chevilleG: [106, 108], piedG: [112, 110],
});
export const BERCE: Mouvement = {
  id: "berce", nom: "Bercer", face: true, charge: "bebe", reconnait: () => false,
  poses: [berce(-3, 2), berce(3, -2)],
  sequence: [[0, 0, 150], [1, 1100, 150], [0, 1100, 0]],
};
