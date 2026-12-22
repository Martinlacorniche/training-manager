// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements/mobilite.ts — garder les deux identiques.
import { type Mouvement, type Pose, type Pt, sansAccent } from "./base";
import { va, milieu, loin, rond, corps, articule, L, q0, troisCotes, miroirX, CUISSE, TIBIA, lourd } from "./renfo";

// ─────────────────────────────────────────────────────────────────────────
// Famille « mobilité » (19/12/2026) : ce qui manquait pour un module
// Mobilité (cheville, hanches, dos). Mêmes gabarits que renfo.ts :
//   – debout (corps) : ≈ 90 de haut, tourné vers la droite ;
//   – quatre pattes (q0) : tête à gauche ;
//   – à genoux : gabarit intermédiaire des ischios nordiques (N) ;
//   – assis vu de face : comme la torsion assise (côté droit de la personne
//     à GAUCHE de l'image).
// Côté PROCHE = droit (…D). « Genou au mur » existe déjà (renfo.ts).
// ─────────────────────────────────────────────────────────────────────────

// Gabarit à genoux (celui des ischios nordiques).
const N = { cuisse: 28, tronc: 44, tete: 12, bras: 20, avb: 19 };

// ── Étirement mollet genou plié (soléaire), face au mur ───────────────────
// Le pied droit derrière, talon au sol ; les deux genoux plient, le bassin
// descend, les mains au mur.
const MUR_DEVANT: [number, number, number, number] = [150, 26, 150, 110];
const soleaire = (h: Pt): Pose => corps({ h, t: 14, cD: [100, 108], cG: [124, 108], mD: [148, 48], mG: [148, 51] });

// ── Étirement du canapé (couch stretch), dos au mur ───────────────────────
// Genou droit au sol contre le mur, le tibia remonte le long du mur ; pied
// gauche à plat devant. Le buste penché se redresse, le bassin avance.
const MUR_DERRIERE: [number, number, number, number] = [58, 30, 58, 110];
const canape = (h: Pt, t: number): Pose => {
  const cG: Pt = [112, 108];
  // Les mains posées sur le genou avant.
  const g = articule(h, cG, L.cuisse, L.tibia, 1), m: Pt = [g[0] - 1, g[1] - 2];
  return corps({ h, t, gD: [68, 106], cD: [62, 87], pD: [61, 78], cG, mD: m, mG: loin(m, [2, 1]) });
};

// ── 90/90 assis (vu de face) : jambe droite devant pliée à 90°, la gauche
// sur le côté pliée à 90° (tibia vers l'arrière) ; on bascule les genoux.
const assis = {
  tete: [100, 44] as Pt, epaule: [100, 58] as Pt, hanche: [100, 100] as Pt,
  // Mains posées au sol, un peu derrière.
  coudeD: [86, 78] as Pt, mainD: [80, 98] as Pt, coudeG: [114, 78] as Pt, mainG: [120, 98] as Pt,
};
const nonanteDroite: Pose = {
  ...assis,
  genouD: [72, 103], chevilleD: [98, 107], piedD: [105, 108],     // tibia en travers, devant
  genouG: [128, 103], chevilleG: [144, 95], piedG: [150, 92],     // tibia vers l'arrière (raccourci)
};
// Le buste se penche au-dessus du tibia avant.
const nonantePenche: Pose = { ...nonanteDroite, tete: [97, 53], epaule: [98, 66], coudeD: [84, 84], mainD: [80, 99], coudeG: [112, 84], mainG: [118, 99] };
// Entre deux : les deux genoux levés, pieds à plat, écartés.
const nonanteMilieu: Pose = {
  ...assis,
  genouD: [82, 80], chevilleD: [80, 106], piedD: [74, 108],
  genouG: [118, 80], chevilleG: [120, 106], piedG: [126, 108],
};

// ── Cercles de hanche à quatre pattes (profil, tête à gauche) ─────────────
// Le genou droit vient devant sous le ventre, s'ouvre sur le côté (la cuisse
// vient vers nous : raccourcie), part derrière, puis se repose.
const carHanche = (genou: Pt, cheville: Pt, pied: Pt): Pose => ({ ...q0, genouD: genou, chevilleD: cheville, piedD: pied });
const carDevant = (() => { const g = va(q0.hanche, 125, CUISSE * 0.95), c = va(g, 5, TIBIA); return carHanche(g, c, va(c, 60, 9)); })();
const carCote = (() => { const g = va(q0.hanche, 60, 14), c = va(g, 0, 33); return carHanche(g, c, va(c, 80, 8)); })();
const carArriere = (() => { const g = va(q0.hanche, 20, CUISSE), c = va(g, -70, 30); return carHanche(g, c, va(c, -10, 8)); })();

// ── Rotation assis sur les talons (profil, tête à gauche, à genoux) ───────
// Assis sur les talons, buste penché sur les cuisses, avant-bras gauche au
// sol ; la main droite derrière la tête, le coude s'ouvre vers le plafond.
const talons = (ouvert: boolean): Pose => {
  const h: Pt = [118, 92];
  const e: Pt = ouvert ? [76, 80] : [75, 83];
  const tete = ouvert ? va(e, 204, N.tete) : va(e, 194, N.tete);
  const m: Pt = [tete[0] + 3, tete[1] - 4];
  // Les deux pliures possibles du bras : on garde la plus haute (ouvert) ou la plus basse.
  const a = milieu(e, m, N.bras, N.avb, 1), b = milieu(e, m, N.bras, N.avb, -1);
  const coude = ouvert ? (a[1] < b[1] ? a : b) : (a[1] < b[1] ? b : a);
  return rond({
    tete, epaule: e, hanche: h,
    coudeD: coude, mainD: m, coudeG: [78, 105], mainG: [58, 107],
    genouD: [94, 106], chevilleD: [122, 106], piedD: [130, 109],
    genouG: [97, 106], chevilleG: [125, 105], piedG: [133, 108],
  });
};

// ── Squat profond tenu (profil) : accroupi talons au sol, coudes entre les
// genoux, mains jointes devant la poitrine ; le buste respire et se redresse.
const squatProfond = (t: number, mains: Pt): Pose =>
  corps({ h: [94, 99], t, cD: [101, 108], cG: [98, 108], mD: mains, mG: loin(mains, [-2, 1]) });

// ── Glissés au mur (de face, dos au mur) : bras en W qui montent en Y ─────
const faceDebout: Pose = {
  tete: [100, 20], epaule: [100, 34], hanche: [100, 70],
  coudeD: [83, 41], mainD: [80, 25], genouD: [97, 89], chevilleD: [96, 108], piedD: [90, 110],
  coudeG: [117, 41], mainG: [120, 25], genouG: [103, 89], chevilleG: [104, 108], piedG: [110, 110],
};
const brasY: Pose = { ...faceDebout, coudeD: [89, 20], mainD: [82, 6], coudeG: [111, 20], mainG: [118, 6] };

// ── Étirement du dos sur un banc (profil, tête à gauche, à genoux) ────────
// Coudes posés au bord du banc, mains derrière la tête ; les fesses reculent
// et la poitrine descend sous le niveau des coudes, la tête entre les bras.
const BANC_BAS: [number, number, number, number][] = [[6, 86, 47, 86], [10, 86, 10, 110], [34, 86, 34, 110]];
const dosBanc = (h: Pt, angTronc: number): Pose => {
  const e = va(h, angTronc, N.tronc), tete = va(e, angTronc + (angTronc > 180 ? -6 : 2), N.tete);
  const coude: Pt = [45, 82], main: Pt = [tete[0] + 3, tete[1] - 8];
  return rond({
    tete, epaule: e, hanche: h,
    coudeD: coude, mainD: main, coudeG: loin(coude, [3, -1]), mainG: loin(main, [3, -1]),
    genouD: [110, 106], chevilleD: [138, 106], piedD: [144, 110],
    genouG: [113, 106], chevilleG: [141, 105], piedG: [147, 109],
  });
};

// ── La reconnaissance des intitulés ───────────────────────────────────────
const s = sansAccent;
const si = (re: RegExp) => (l: string) => re.test(s(l)) && !lourd(l);
const etir = (l: string) => /etir|stretch/.test(s(l));

const estSoleaire = (l: string) => etir(l) && /soleaire|mollets?.{0,12}(genou|jambe)s? (plie|flechi)/.test(s(l));
const estCanape = si(/canape|couch ?stretch/);
const est9090 = si(/\b90 ?[/-] ?90\b|quatre-vingt-dix/);
const estCarHanche = si(/(cercle|rotation)s? (de |des |d.)?(la )?hanches?.*(4 pattes|quatre pattes|quadrupedie)|\bcars? (de |des )?(la )?hanches?|hip cars?\b/);
const estTalons = si(/rotation\w*( thoracique\w*)? (assis|a genoux).{0,6}(sur )?(les |ses )?talons|assis sur (les |ses )?talons.*rotation|lumbar.?lock/);
const estSquatProfond = si(/squat\w* (profond|bas|complet|asiatique)\w* (tenu|maintenu|statique)|squat\w* (tenu|hold)|deep squat|malasana|accroupi\w* (tenu|talons)/);
const estGlisses = si(/gliss\w* (au|contre le|le long du) mur|wall ?slides?/);
const estDosBanc = (l: string) => etir(l) && si(/(dos|dorsa\w*|lats?)\b.{0,12}(sur|contre) (un |une |le |la )?(banc|chaise|box|caisse)/)(l);

export const MOBILITE: Mouvement[] = [
  ...troisCotes({
    id: "etirement-soleaire", nom: "Étirement mollet genou plié (soléaire)", test: estSoleaire, c: "D", membre: "jambe",
    decor: [MUR_DEVANT], poses: [soleaire([108, 72]), soleaire([112, 80])], sequence: [[0, 0, 600], [1, 1500, 2500], [0, 1500, 0]],
  }),
  ...troisCotes({
    id: "etirement-canape", nom: "Étirement du canapé", test: estCanape, c: "D", membre: "jambe",
    decor: [MUR_DERRIERE], poses: [canape([84, 94], 35), canape([86, 97], -2)], sequence: [[0, 0, 600], [1, 1800, 2500], [0, 1800, 0]],
  }),
  ...troisCotes({
    id: "90-90", nom: "90/90 (rotation de hanche)", test: est9090, c: "D", membre: "jambe", face: true,
    poses: [nonanteDroite, nonantePenche], sequence: [[0, 0, 500], [1, 1500, 1500], [0, 1500, 0]],
    sansCote: {
      poses: [nonanteMilieu, nonanteDroite, miroirX(nonanteDroite)],
      sequence: [[0, 0, 200], [1, 900, 800], [0, 900, 200], [2, 900, 800], [0, 900, 0]],
    },
  }),
  ...troisCotes({
    id: "cercles-hanche-quatre-pattes", nom: "Cercles de hanche à quatre pattes", test: estCarHanche, c: "D", membre: "jambe",
    poses: [q0, carDevant, carCote, carArriere], sequence: [[0, 0, 200], [1, 700, 100], [2, 700, 100], [3, 700, 100], [0, 700, 0]],
  }),
  ...troisCotes({
    id: "rotation-assis-talons", nom: "Rotation assis sur les talons", test: estTalons, c: "D", membre: "bras",
    poses: [talons(false), talons(true)], sequence: [[0, 0, 300], [1, 1200, 800], [0, 1200, 0]],
  }),
  {
    id: "squat-profond-tenu", nom: "Squat profond tenu", reconnait: estSquatProfond,
    poses: [squatProfond(32, [124, 72]), squatProfond(22, [122, 66])], sequence: [[0, 0, 600], [1, 1800, 1200], [0, 1800, 0]],
  },
  {
    id: "glisses-au-mur", nom: "Glissés au mur", face: true, reconnait: estGlisses,
    poses: [faceDebout, brasY], sequence: [[0, 0, 300], [1, 1500, 400], [0, 1500, 0]],
  },
  {
    id: "etirement-dos-banc", nom: "Étirement du dos sur un banc", reconnait: estDosBanc, decor: BANC_BAS,
    poses: [dosBanc([108, 78], 186), dosBanc([112, 80], 168)], sequence: [[0, 0, 600], [1, 1800, 2500], [0, 1800, 0]],
  },
];
