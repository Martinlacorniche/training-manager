// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements/echauffement.ts — garder les deux identiques.
import { type Mouvement, type Pose, type Membre, type Pt, sansAccent, cote, decale, miroirMembres } from "./base";

// ─────────────────────────────────────────────────────────────────────────
// Échauffement, étirements et retour au calme.
// Debout : même gabarit que « sautille » (≈ 90 de haut) ; au sol : même
// gabarit que le pont fessier (tête à gauche). Vue de face quand le geste
// se lit mieux ainsi (côté droit de la personne à GAUCHE de l'image).
// ─────────────────────────────────────────────────────────────────────────

// Miroir d'une pose vue de face : x → 200 − x, et les membres droit/gauche échangés.
const miroirFace = (p: Pose): Pose =>
  miroirMembres(Object.fromEntries(Object.entries(p).map(([k, [x, y]]) => [k, [200 - x, y]])) as Pose);

// Main à L du point o, dans la direction de l'angle a (0 = vers le bas, 90 = devant, 180 = en haut).
const bout = (o: Pt, L: number, a: number): Pt => {
  const r = (a * Math.PI) / 180;
  return [Math.round((o[0] + L * Math.sin(r)) * 10) / 10, Math.round((o[1] + L * Math.cos(r)) * 10) / 10];
};

const l = (s: string) => sansAccent(s);
const etir = (s: string) => /etir|stretch/.test(l(s));

// Fabrique la variante gauche, la variante droite et la version sans côté.
// Les poses sont décrites côté DROIT qui travaille (membre D).
function troisCotes(o: {
  id: string; nom: string; detecte: (s: string) => boolean;
  poses: Pose[]; sequence: [number, number, number][];
  membre: "jambe" | "bras"; face?: boolean;
}): Mouvement[] {
  const miroir = o.face ? miroirFace : miroirMembres;
  const base = { poses: o.poses, sequence: o.sequence, face: o.face };
  return [
    { ...base, id: `${o.id}-gauche`, nom: `${o.nom}, gauche`, poses: o.poses.map(miroir),
      reconnait: (s) => o.detecte(s) && cote(s) === "G", travail: `${o.membre}G` as Membre },
    { ...base, id: `${o.id}-droite`, nom: `${o.nom}, droite`,
      reconnait: (s) => o.detecte(s) && cote(s) === "D", travail: `${o.membre}D` as Membre },
    { ...base, id: o.id, nom: o.nom, reconnait: o.detecte },
  ];
}

// ── Postures de référence ─────────────────────────────────────────────────
// Debout de profil, tourné vers la droite (comme « sautille »).
const debout: Pose = {
  tete: [100, 22], epaule: [100, 36], hanche: [100, 70],
  coudeD: [97, 54], mainD: [99, 70], genouD: [102, 89], chevilleD: [100, 108], piedD: [109, 110],
  coudeG: [103, 54], mainG: [104, 70], genouG: [99, 89], chevilleG: [98, 108], piedG: [107, 110],
};
// Bras de course : le droit en arrière, le gauche devant (coudes à 90°).
const brasCourse = { coudeD: [90, 50] as Pt, mainD: [96, 64] as Pt, coudeG: [108, 51] as Pt, mainG: [121, 44] as Pt };
// Debout de face, bras le long du corps.
const face: Pose = {
  tete: [100, 20], epaule: [100, 34], hanche: [100, 70],
  coudeD: [89, 50], mainD: [86, 66], genouD: [95, 89], chevilleD: [93, 108], piedD: [87, 110],
  coudeG: [111, 50], mainG: [114, 66], genouG: [105, 89], chevilleG: [107, 108], piedG: [113, 110],
};
// De face, mains sur les hanches.
const faceMainsHanches: Pose = { ...face, coudeD: [80, 52], mainD: [91, 68], coudeG: [120, 52], mainG: [109, 68] };

// ── 1. Jumping jacks (de face) ────────────────────────────────────────────
const jjOuvert: Pose = {
  ...face, hanche: [100, 68],
  coudeD: [86, 24], mainD: [81, 9], coudeG: [114, 24], mainG: [119, 9],
  genouD: [89, 87], chevilleD: [79, 105], piedD: [73, 109], genouG: [111, 87], chevilleG: [121, 105], piedG: [127, 109],
};

// ── 2. Montées de genoux / 3. talon-fesses / 6. footing (de profil) ───────
const genouHaut: Pose = {
  ...decale(debout, 0, -3), ...brasCourse,
  genouD: [118, 64], chevilleD: [116, 83], piedD: [124, 86],
  genouG: [100, 86], chevilleG: [99, 105], piedG: [108, 108],
};
const talonFesse: Pose = {
  ...decale(debout, 0, -2), ...brasCourse,
  genouD: [103, 87], chevilleD: [90, 74], piedD: [88, 66],
  genouG: [100, 86], chevilleG: [99, 105], piedG: [108, 108],
};
const foulee: Pose = {
  ...decale(debout, 0, -2), ...brasCourse,
  genouD: [112, 82], chevilleD: [105, 99], piedD: [113, 102],
  genouG: [100, 86], chevilleG: [99, 105], piedG: [108, 108],
};
// L'autre côté : jambes et bras échangés (bras opposé à la jambe).
const alterne = (p: Pose) => miroirMembres(p);

// ── 4. Pas chassés (de face) ──────────────────────────────────────────────
const chasseOuvert: Pose = {
  ...face, tete: [100, 22], epaule: [100, 36], hanche: [100, 72],
  coudeD: [86, 50], mainD: [80, 62], coudeG: [114, 50], mainG: [120, 62],
  genouD: [88, 90], chevilleD: [82, 108], piedD: [76, 110], genouG: [112, 90], chevilleG: [118, 108], piedG: [124, 110],
};
const chasseJoint: Pose = {
  ...chasseOuvert, tete: [100, 16], epaule: [100, 30], hanche: [100, 66],
  coudeD: [86, 44], mainD: [80, 56], coudeG: [114, 44], mainG: [120, 56],
  genouD: [96, 84], chevilleD: [96, 102], piedD: [91, 105], genouG: [104, 84], chevilleG: [104, 102], piedG: [109, 105],
};

// ── 5. Corde à sauter (de profil) ─────────────────────────────────────────
// Sur les pointes, coudes au corps, les mains font de petits cercles.
const corde = (dy: number, main: Pt): Pose => ({
  ...decale(debout, 0, dy),
  coudeD: [99, 53 + dy], mainD: [main[0], main[1] + dy], coudeG: [101, 53 + dy], mainG: [main[0] + 2, main[1] + dy - 1],
  genouD: [103, 88 + dy], chevilleD: [100, 104 + dy], piedD: [108, 110 + dy],
  genouG: [101, 88 + dy], chevilleG: [98, 104 + dy], piedG: [106, 110 + dy],
});

// ── 7. Marche sur pointes (de profil) ─────────────────────────────────────
const pointes: Pose = {
  ...decale(debout, 0, -4), coudeD: [92, 49], mainD: [88, 63], coudeG: [106, 49], mainG: [112, 62],
  genouD: [106, 85], chevilleD: [108, 102], piedD: [116, 109], genouG: [95, 85], chevilleG: [88, 101], piedG: [95, 109],
};

// ── 8. Cercles d'épaules (de profil) : bras tendus, la main fait le tour ──
const cercleBras = (a: number): Pose => {
  const e = debout.epaule;
  return { ...debout, coudeD: bout(e, 16, a), mainD: bout(e, 31, a), coudeG: bout(e, 16, a - 12), mainG: bout(e, 31, a - 12) };
};
const tour = [0, 45, 90, 135, 180, 225, 270, 315].map(cercleBras);

// ── 9. Rotations du tronc (de face) : les bras s'enroulent autour du buste ─
const rotation = (s: 1 | -1): Pose => {
  const p: Pose = {
    ...face, tete: [100 - 3 * s, 20],
    // Le bras droit part derrière, le gauche croise devant (s = 1 : vers la droite de la personne).
    coudeD: [84, 42], mainD: [70, 50], coudeG: [92, 46], mainG: [78, 55],
    genouD: [93, 89], chevilleD: [89, 108], piedD: [83, 110], genouG: [107, 89], chevilleG: [111, 108], piedG: [117, 110],
  };
  return s === 1 ? p : { ...miroirFace(p), tete: [103, 20] };
};

// ── 10. Ouvertures de hanches (de face) ───────────────────────────────────
const genouDevant: Pose = { ...faceMainsHanches, genouD: [93, 58], chevilleD: [92, 78], piedD: [89, 83] };
const genouOuvert: Pose = { ...faceMainsHanches, genouD: [78, 62], chevilleD: [86, 80], piedD: [82, 86] };

// ── 11. Rotations cervicales (de face) ────────────────────────────────────
const tete = (x: number, y: number): Pose => ({ ...faceMainsHanches, tete: [x, y] });

// ── 12. Cercles de chevilles (de profil) : sur une jambe, la pointe tourne ─
const chevilleLevee = (pied: Pt): Pose => ({
  ...debout, coudeD: [90, 50], mainD: [96, 66], coudeG: [92, 50], mainG: [98, 66],
  genouD: [116, 80], chevilleD: [119, 97], piedD: pied,
});

// ── 13. Étirement quadriceps (debout, talon tenu contre la fesse) ────────
const quad = (k: number): Pose => ({
  ...debout,
  genouD: [99 - k, 89], chevilleD: [87 - k, 75], piedD: [83 - k, 68],
  coudeD: [93, 53], mainD: [87 - k, 72],
  coudeG: [112, 46], mainG: [127, 47],
});

// ── 14. Étirement ischios : assis, jambe tendue devant, buste penché vers le pied ──
// (gabarit « au sol » ; la jambe éloignée pliée, le pied contre la cuisse.)
const ischio = (k: number): Pose => ({
  tete: [124 + 2 * k, 58 + 2 * k], epaule: [110 + 2 * k, 68 + 2 * k], hanche: [66, 104],
  coudeD: [126 + k, 82 + k], mainD: [141 + k / 2, 97], coudeG: [128 + k, 81 + k], mainG: [143 + k / 2, 96],
  genouD: [104, 106], chevilleD: [140, 106], piedD: [145, 98],
  genouG: [96, 94], chevilleG: [84, 105], piedG: [92, 107],
});

// ── 15. Étirement mollets : fente contre un mur, talon arrière au sol ────
const mollet = (k: number): Pose => {
  const up = (p: Pt): Pt => [p[0] + k, p[1] + k / 3];
  return {
    tete: up([110, 31]), epaule: up([103, 43]), hanche: up([84, 74]),
    coudeD: up([120, 45]), mainD: [136, 40], coudeG: up([119, 47]), mainG: [135, 43],
    genouD: up([74, 90]), chevilleD: [64, 107], piedD: [73, 110],
    genouG: up([99, 86]), chevilleG: [102, 106], piedG: [111, 110],
  };
};

// ── 16. Étirement psoas : fente basse, genou arrière au sol ───────────────
const psoas = (k: number): Pose => {
  const up = (p: Pt): Pt => [p[0] + k, p[1] + k / 2];
  return {
    tete: up([92, 43]), epaule: up([91, 57]), hanche: up([88, 93]),
    coudeD: up([96, 74]), mainD: [108, 86], coudeG: up([98, 74]), mainG: [110, 86],
    genouD: [77, 107], chevilleD: [58, 108], piedD: [50, 109],
    genouG: [108, 87], chevilleG: [110, 107], piedG: [119, 110],
  };
};

// ── 17. Étirement pectoraux : bras tendu vers l'arrière ───────────────────
const pecto = (k: number): Pose => ({
  ...debout, tete: [102 + k, 22], epaule: [101 + k, 36],
  coudeD: [84, 37 - k], mainD: [68, 36 - 2 * k], coudeG: [104, 54], mainG: [106, 70],
});

// ── 18. Étirement triceps (de face) : coude au-dessus de la tête ─────────
const triceps = (k: number): Pose => ({
  ...face, tete: [107 + k, 23],
  coudeD: [86 + k, 11], mainD: [95 + k, 30],
  coudeG: [116, 22], mainG: [91 + k, 9],
});

// ── 19. Étirement dorsal (de face) : bras par-dessus, buste incliné ──────
const brasHaut: Pose = { ...face, coudeD: [92, 20], mainD: [95, 6], coudeG: [108, 20], mainG: [105, 6] };
const dorsal = (k: number): Pose => ({
  ...face, tete: [114 + k, 25 + k / 2], epaule: [109 + k / 2, 36], hanche: [97, 70],
  coudeD: [101 + k / 2, 18], mainD: [116 + k, 7 + k / 2],
  coudeG: [121, 50], mainG: [119, 66],
  genouD: [92, 89], chevilleD: [90, 108], piedD: [84, 110], genouG: [104, 89], chevilleG: [108, 108], piedG: [114, 110],
});

// ── 20. Étirement adducteurs : papillon assis (de face) ──────────────────
const papillon = (k: number): Pose => ({
  tete: [100, 46 + k], epaule: [100, 62 + k], hanche: [100, 104],
  coudeD: [87, 80 + k / 2], mainD: [95, 99], coudeG: [113, 80 + k / 2], mainG: [105, 99],
  genouD: [70 - k / 2, 96 + k], chevilleD: [93, 105], piedD: [99, 107],
  genouG: [130 + k / 2, 96 + k], chevilleG: [107, 105], piedG: [101, 107],
});

// ── 21. Posture de l'enfant (au sol, tête à gauche) ──────────────────────
const enfant = (k: number): Pose => ({
  tete: [55, 100 - k / 2], epaule: [71, 95 - k], hanche: [122, 85 - k],
  coudeD: [92, 103], mainD: [114, 107], coudeG: [94, 102], mainG: [116, 106],
  genouD: [92, 106], chevilleD: [128, 106], piedD: [138, 108],
  genouG: [94, 105], chevilleG: [130, 105], piedG: [140, 107],
});

// ── 22. Cobra (sur le ventre, tête à gauche) ─────────────────────────────
const cobraJambes = {
  genouD: [140, 106] as Pt, chevilleD: [176, 106] as Pt, piedD: [185, 108] as Pt,
  genouG: [142, 105] as Pt, chevilleG: [178, 105] as Pt, piedG: [187, 107] as Pt,
};
const cobraBas: Pose = {
  ...cobraJambes, tete: [36, 99], epaule: [52, 102], hanche: [104, 104],
  coudeD: [68, 92], mainD: [56, 106], coudeG: [70, 91], mainG: [58, 105],
};
const cobraHaut: Pose = {
  ...cobraJambes, tete: [46, 60], epaule: [58, 74], hanche: [104, 104],
  coudeD: [74, 90], mainD: [62, 107], coudeG: [76, 89], mainG: [64, 106],
};

// ── 23. Lombaires (sur le dos, tête à gauche) ────────────────────────────
const dos: Pose = {
  tete: [30, 101], epaule: [48, 104], hanche: [100, 104],
  coudeD: [70, 107], mainD: [92, 108], coudeG: [72, 106], mainG: [94, 107],
  genouD: [136, 106], chevilleD: [172, 106], piedD: [176, 98],
  genouG: [138, 105], chevilleG: [174, 105], piedG: [178, 97],
};
const genouPoitrine = (k: number): Pose => ({
  ...dos, genouD: [84 - k, 74 - k], chevilleD: [116 - k, 66 - k], piedD: [123 - k, 61 - k],
  coudeD: [62, 88], mainD: [80 - k, 76 - k], coudeG: [64, 87], mainG: [82 - k, 75 - k],
});
const deuxGenoux = (k: number): Pose => ({
  ...genouPoitrine(k), genouG: [86 - k, 72 - k], chevilleG: [118 - k, 64 - k], piedG: [125 - k, 59 - k],
});

// ── 24. Respiration (sur le dos, genoux fléchis, mains sur le ventre) ────
const respi = (k: number): Pose => ({
  tete: [30, 101], epaule: [48, 104 - k / 3], hanche: [100, 104 - k / 2],
  coudeD: [66, 107], mainD: [84, 98 - k], coudeG: [68, 106], mainG: [86, 97 - k],
  genouD: [131, 78], chevilleD: [148, 104], piedD: [161, 108],
  genouG: [134, 76], chevilleG: [152, 103], piedG: [165, 107],
});

// ── Reconnaissance ────────────────────────────────────────────────────────
const estQuad = (s: string) => /quadri|quad\b|quads\b/.test(l(s)) && (etir(s) || /^quadriceps? (gauche|droit)/.test(l(s).trim()));
const estIschio = (s: string) => /ischio/.test(l(s)) && (etir(s) || /^ischios?(-jambiers)? (gauche|droit)/.test(l(s).trim()));
const estMollet = (s: string) => /mollet/.test(l(s)) && etir(s);
const estPsoas = (s: string) => /psoas/.test(l(s)) || (etir(s) && /flechisseur/.test(l(s))) || /^flechisseurs?( de (la |des )?hanches?)?( gauche| droite?)?$/.test(l(s).trim());
const estPecto = (s: string) => /pector/.test(l(s)) && etir(s);
const estTriceps = (s: string) => /triceps/.test(l(s)) && etir(s);
const estDorsal = (s: string) => /dorsa/.test(l(s)) && etir(s);

export const ECHAUFFEMENT: Mouvement[] = [
  // ── Étirements (les plus précis d'abord) ──
  ...troisCotes({
    id: "etirement-quadriceps", nom: "Étirement quadriceps", detecte: estQuad, membre: "jambe",
    poses: [debout, quad(0), quad(2)],
    sequence: [[0, 0, 300], [1, 900, 1200], [2, 1500, 2500], [1, 1500, 1200], [0, 900, 0]],
  }),
  ...troisCotes({
    id: "etirement-ischios", nom: "Étirement ischios", detecte: estIschio, membre: "jambe",
    poses: [ischio(0), ischio(3)],
    sequence: [[0, 0, 800], [1, 1800, 2500], [0, 1800, 0]],
  }),
  ...troisCotes({
    id: "etirement-mollets", nom: "Étirement mollets", detecte: estMollet, membre: "jambe",
    poses: [mollet(0), mollet(3)],
    sequence: [[0, 0, 800], [1, 1800, 2500], [0, 1800, 0]],
  }),
  ...troisCotes({
    id: "etirement-psoas", nom: "Étirement psoas", detecte: estPsoas, membre: "jambe",
    poses: [psoas(0), psoas(3)],
    sequence: [[0, 0, 800], [1, 1800, 2500], [0, 1800, 0]],
  }),
  ...troisCotes({
    id: "etirement-pectoraux", nom: "Étirement pectoraux", detecte: estPecto, membre: "bras",
    poses: [pecto(0), pecto(3)],
    sequence: [[0, 0, 800], [1, 1800, 2500], [0, 1800, 0]],
  }),
  ...troisCotes({
    id: "etirement-triceps", nom: "Étirement triceps", detecte: estTriceps, membre: "bras", face: true,
    poses: [triceps(0), triceps(2)],
    sequence: [[0, 0, 800], [1, 1800, 2500], [0, 1800, 0]],
  }),
  ...troisCotes({
    id: "etirement-dorsal", nom: "Étirement dorsal", detecte: estDorsal, membre: "bras", face: true,
    poses: [brasHaut, dorsal(0), dorsal(3)],
    sequence: [[0, 0, 600], [1, 1500, 800], [2, 1500, 2500], [0, 1800, 0]],
  }),
  {
    id: "etirement-adducteurs", nom: "Étirement adducteurs (papillon)", face: true,
    reconnait: (s) => (/adducteur/.test(l(s)) && etir(s)) || /papillon/.test(l(s)),
    poses: [papillon(0), papillon(4)],
    sequence: [[0, 0, 800], [1, 2000, 2500], [0, 2000, 0]],
  },
  {
    id: "posture-enfant", nom: "Posture de l'enfant",
    reconnait: (s) => /posture (de l.?)?enfant|child/.test(l(s)),
    poses: [enfant(0), enfant(3)],
    sequence: [[0, 0, 500], [1, 3000, 500], [0, 4000, 0]],
  },
  {
    id: "cobra", nom: "Cobra",
    reconnait: (s) => /cobra/.test(l(s)),
    poses: [cobraBas, cobraHaut],
    sequence: [[0, 0, 800], [1, 2000, 2500], [0, 2000, 0]],
  },
  {
    id: "lombaires-gauche", nom: "Lombaires, genou gauche", travail: "jambeG",
    reconnait: (s) => /lombaire/.test(l(s)) && cote(s) === "G",
    poses: [dos, genouPoitrine(0), genouPoitrine(3)].map(miroirMembres),
    sequence: [[0, 0, 500], [1, 1200, 800], [2, 1500, 2500], [1, 1500, 800], [0, 1200, 0]],
  },
  {
    id: "lombaires-droite", nom: "Lombaires, genou droit", travail: "jambeD",
    reconnait: (s) => /lombaire/.test(l(s)) && cote(s) === "D",
    poses: [dos, genouPoitrine(0), genouPoitrine(3)],
    sequence: [[0, 0, 500], [1, 1200, 800], [2, 1500, 2500], [1, 1500, 800], [0, 1200, 0]],
  },
  {
    id: "lombaires", nom: "Lombaires, genoux à la poitrine",
    reconnait: (s) => /lombaire/.test(l(s)),
    poses: [dos, deuxGenoux(0), deuxGenoux(3)],
    sequence: [[0, 0, 500], [1, 1200, 800], [2, 1500, 2500], [1, 1500, 800], [0, 1200, 0]],
  },
  {
    id: "respiration", nom: "Respiration abdominale",
    reconnait: (s) => /respiration/.test(l(s)),
    poses: [respi(0), respi(5)],
    // Inspire lente, courte pause, expire plus longue.
    sequence: [[0, 0, 500], [1, 3000, 500], [0, 4000, 0]],
  },

  // ── Échauffement ──
  {
    id: "jumping-jacks", nom: "Jumping jacks", face: true,
    reconnait: (s) => /jumping|flash ?dance/.test(l(s)),
    poses: [face, jjOuvert],
    sequence: [[0, 0, 60], [1, 280, 60], [0, 280, 0]],
  },
  {
    id: "montees-genoux", nom: "Montées de genoux",
    reconnait: (s) => /montee?s? (de )?genou|skipping/.test(l(s)),
    poses: [genouHaut, alterne(genouHaut)],
    sequence: [[0, 0, 40], [1, 220, 40], [0, 220, 0]],
  },
  {
    id: "talon-fesses", nom: "Talon-fesses",
    reconnait: (s) => /talons?[- ]?fesses?/.test(l(s)),
    poses: [talonFesse, alterne(talonFesse)],
    sequence: [[0, 0, 40], [1, 220, 40], [0, 220, 0]],
  },
  {
    id: "pas-chasses", nom: "Pas chassés", face: true,
    reconnait: (s) => /pas chasse/.test(l(s)),
    poses: [decale(chasseOuvert, -24, 0), decale(chasseJoint, -12, 0), chasseOuvert, decale(chasseJoint, 12, 0), decale(chasseOuvert, 24, 0)],
    sequence: [[0, 0, 60], [1, 220, 0], [2, 220, 60], [3, 220, 0], [4, 220, 60], [3, 220, 0], [2, 220, 60], [1, 220, 0]],
  },
  {
    id: "corde-a-sauter", nom: "Corde à sauter",
    reconnait: (s) => /corde (a )?sauter|sauts? (de |des )?chevilles?/.test(l(s)),
    poses: [corde(0, [112, 70]), corde(-4, [116, 63]), corde(-7, [112, 58]), corde(-4, [108, 65])],
    sequence: [[0, 0, 0], [1, 110, 0], [2, 110, 0], [3, 110, 0], [0, 110, 0]],
  },
  {
    id: "footing-sur-place", nom: "Footing sur place",
    reconnait: (s) => /(footing|course|trot\w*) sur place/.test(l(s)),
    poses: [foulee, alterne(foulee)],
    sequence: [[0, 0, 40], [1, 260, 40], [0, 260, 0]],
  },
  {
    id: "marche-pointes", nom: "Marche sur pointes",
    reconnait: (s) => /marche (sur (les )?)?pointes/.test(l(s)),
    poses: [pointes, alterne(pointes)],
    sequence: [[0, 0, 100], [1, 450, 100], [0, 450, 0]],
  },
  {
    id: "cercles-epaules-arriere", nom: "Cercles d'épaules, arrière",
    reconnait: (s) => /(cercle|rotation|moulinet)s? (d.|des |de )?(epaule|bras)/.test(l(s)) && /arriere/.test(l(s)) && !/avant/.test(l(s)),
    // Arrière : la main passe devant, monte, puis redescend derrière.
    poses: tour,
    sequence: [[0, 0, 0], [1, 150, 0], [2, 150, 0], [3, 150, 0], [4, 150, 0], [5, 150, 0], [6, 150, 0], [7, 150, 0]],
  },
  {
    id: "cercles-epaules", nom: "Cercles d'épaules",
    reconnait: (s) => /(cercle|rotation|moulinet)s? (d.|des |de )?(epaule|bras)/.test(l(s)),
    // Avant : la main passe derrière, monte, puis redescend devant.
    poses: tour,
    sequence: [[0, 0, 0], [7, 150, 0], [6, 150, 0], [5, 150, 0], [4, 150, 0], [3, 150, 0], [2, 150, 0], [1, 150, 0]],
  },
  {
    id: "rotations-tronc", nom: "Rotations du tronc", face: true,
    reconnait: (s) => /rotations? (du |de |des )?(tronc|buste|thoracique)|mobili(sation|te) (du )?(thoracique|dos)/.test(l(s)),
    poses: [rotation(1), rotation(-1)],
    sequence: [[0, 0, 150], [1, 650, 150], [0, 650, 0]],
  },
  {
    id: "ouvertures-hanches", nom: "Ouvertures de hanches", face: true,
    reconnait: (s) => /(rotation|ouverture|cercle)s? (de |des |d.)?(la )?hanches?|mobilite (de |des )?(la )?hanches?/.test(l(s)),
    poses: [faceMainsHanches, genouDevant, genouOuvert, miroirFace(genouDevant), miroirFace(genouOuvert)],
    sequence: [[0, 0, 100], [1, 400, 0], [2, 400, 100], [0, 400, 100], [3, 400, 0], [4, 400, 100], [0, 400, 0]],
  },
  {
    id: "rotations-cervicales", nom: "Rotations cervicales", face: true,
    reconnait: (s) => /cervical|rotations? (de la |du )?(tete|cou)/.test(l(s)),
    poses: [tete(100, 20), tete(108, 22), tete(100, 24), tete(92, 22)],
    sequence: [[0, 0, 200], [1, 900, 300], [2, 900, 200], [3, 900, 300], [0, 900, 0]],
  },
  {
    id: "cercles-chevilles", nom: "Cercles de chevilles", travail: "jambeD",
    reconnait: (s) => /(cercle|rotation)s? (de |des )?chevilles?|activation (de la |des )?chevilles?/.test(l(s)),
    poses: [chevilleLevee([123, 105]), chevilleLevee([127, 101]), chevilleLevee([128, 93]), chevilleLevee([124, 98])],
    sequence: [[0, 0, 0], [1, 250, 0], [2, 250, 0], [3, 250, 0], [0, 250, 0]],
  },
];
