// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements/jambes.ts — garder les deux identiques.
import { type Mouvement, type Pose, type Pt, sansAccent, cote, decale, miroirMembres } from "./base";
import { MARCHE, stepBas, stepHaut } from "./halteres";

// ─────────────────────────────────────────────────────────────────────────
// Famille « jambes » : squats, fentes, chaise, mollets, sauts, burpees…
// Vue de profil, le personnage regarde vers la droite (côté proche = droit).
// Pour garder les proportions du bonhomme « sautille » (~90 de haut), on ne
// place que la hanche, l'inclinaison du tronc, les chevilles et les mains :
// genoux et coudes sont calculés à partir des longueurs des segments.
// ─────────────────────────────────────────────────────────────────────────

const RAD = Math.PI / 180;
const L = { tronc: 34, tete: 14, cuisse: 20, tibia: 19.5, bras: 18, avantBras: 16 };
const rond = ([x, y]: Pt): Pt => [Math.round(x), Math.round(y)];

// Articulation intermédiaire (genou, coude) entre a et b, segments l1 et l2.
// sens +1 : du côté (uy, −ux) — genou devant quand la jambe descend ;
// sens −1 : de l'autre côté — coude derrière quand le bras pend.
function articule(a: Pt, b: Pt, l1: number, l2: number, sens: 1 | -1): Pt {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  const dd = Math.min(d, l1 + l2 - 0.01);
  const x = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const ux = dx / d, uy = dy / d;
  return [a[0] + ux * x + sens * uy * h, a[1] + uy * x - sens * ux * h];
}

type Spec = {
  h: Pt;            // hanche
  t?: number;       // inclinaison du tronc vers l'avant (°), 0 = droit
  cD: Pt; cG: Pt;   // chevilles
  pD?: Pt; pG?: Pt; // pointes de pied (défaut : pied à plat vers l'avant)
  mD: Pt; mG: Pt;   // mains
  gD?: Pt; gG?: Pt; // genoux imposés (rare)
};
const aPlat = (c: Pt): Pt => [c[0] + 9, c[1] + 2];
const surPointe = (c: Pt): Pt => [c[0] + 4, c[1] + 9];   // talon levé, orteils vers le bas
function corps(s: Spec): Pose {
  const t = (s.t ?? 0) * RAD;
  const epaule: Pt = [s.h[0] + L.tronc * Math.sin(t), s.h[1] - L.tronc * Math.cos(t)];
  const tete: Pt = [epaule[0] + L.tete * Math.sin(t * 0.8), epaule[1] - L.tete * Math.cos(t * 0.8)];
  const p: Pose = {
    tete, epaule, hanche: s.h,
    coudeD: articule(epaule, s.mD, L.bras, L.avantBras, -1), mainD: s.mD,
    genouD: s.gD ?? articule(s.h, s.cD, L.cuisse, L.tibia, 1), chevilleD: s.cD, piedD: s.pD ?? aPlat(s.cD),
    coudeG: articule(epaule, s.mG, L.bras, L.avantBras, -1), mainG: s.mG,
    genouG: s.gG ?? articule(s.h, s.cG, L.cuisse, L.tibia, 1), chevilleG: s.cG, piedG: s.pG ?? aPlat(s.cG),
  };
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, rond(v)])) as Pose;
}
// Vue de face : on inverse gauche/droite ET on retourne le dessin autour de x = 100.
const miroirFace = (p: Pose): Pose => {
  const m = miroirMembres(p);
  return Object.fromEntries(Object.entries(m).map(([k, [x, y]]) => [k, [200 - x, y]])) as Pose;
};

// ── Debout (référence : le bonhomme « sautille ») ─────────────────────────
const debout = (x = 100, bras?: { mD: Pt; mG: Pt }): Pose => corps({
  h: [x, 70], cD: [x + 1, 108], cG: [x - 2, 108],
  mD: bras?.mD ?? [x + 2, 69], mG: bras?.mG ?? [x - 1, 69],
});

// ── 1. Squat ──────────────────────────────────────────────────────────────
// Talons au sol, fesses en arrière, cuisses à l'horizontale, dos droit penché,
// bras tendus devant pour l'équilibre.
const squatHaut = corps({ h: [100, 70], cD: [101, 108], cG: [98, 108], mD: [104, 68], mG: [101, 68] });
const squatBas = corps({ h: [84, 91], t: 38, cD: [101, 108], cG: [98, 108], mD: [134, 62], mG: [131, 63] });

// ── 2. Squat sauté ────────────────────────────────────────────────────────
const sauteArme = corps({ h: [86, 88], t: 40, cD: [101, 108], cG: [98, 108], mD: [86, 86], mG: [84, 85] });
const sauteAir = corps({
  h: [101, 62], t: 4, cD: [102, 100], cG: [99, 100], pD: surPointe([102, 100]), pG: surPointe([99, 100]),
  mD: [128, 22], mG: [125, 23],
});

// ── 3-8. Fentes (jambe avant = droite, côté proche) ───────────────────────
// Genou avant au-dessus de la cheville, cuisse avant horizontale, genou
// arrière qui frôle le sol, tronc droit.
const brasLong = (h: Pt): { mD: Pt; mG: Pt } => ({ mD: [h[0] + 3, h[1] - 3], mG: [h[0], h[1] - 3] });
const fenteSpec = { h: [106, 86] as Pt, cD: [126, 108] as Pt, cG: [84, 101] as Pt, pG: [91, 108] as Pt };
const fenteD = corps({ ...fenteSpec, ...brasLong(fenteSpec.h) });
const fenteG = miroirMembres(fenteD);
const deboutAvant = debout(100);    // fente avant : on part pieds joints en arrière et on avance
const deboutArriere = debout(125);  // fente arrière : on part sur le pied avant et on recule
// Fentes marchées : passage debout sur la jambe avant, l'autre genou qui monte.
const passageG = corps({ h: [116, 71], t: 3, cD: [118, 108], cG: [112, 94], pG: [119, 99], mD: [110, 66], mG: [128, 64] });
const passageD = miroirMembres(passageG);
// Fentes sautées : en l'air, jambes presque réunies pendant le changement.
const fenteAir = corps({
  h: [106, 70], cD: [112, 99], cG: [97, 99], pD: surPointe([112, 99]), pG: surPointe([97, 99]),
  mD: [124, 48], mG: [120, 50],
});
// Fente avec rotation : bras tendus devant, puis le buste tourne (un bras s'ouvre en arrière).
const fenteBrasDevant = corps({ ...fenteSpec, mD: [139, 56], mG: [137, 57] });
const fenteRotD = corps({ ...fenteSpec, mD: [76, 56], mG: [138, 56] });
const fenteRotG = miroirMembres(corps({ ...fenteSpec, mD: [138, 56], mG: [76, 56] }));

// ── 5. Fente bulgare (jambe avant = droite) ───────────────────────────────
// Le pied arrière repose sur une chaise (dessus du pied à ~y 87).
const bulgareHaut = corps({ h: [108, 73], t: 8, cD: [125, 108], cG: [82, 86], pG: [73, 88], mD: [111, 74], mG: [108, 74] });
const bulgareBas = corps({ h: [103, 88], t: 12, cD: [125, 108], cG: [82, 86], pG: [73, 88], mD: [108, 88], mG: [105, 88] });

// ── 9. Pistol squat (jambe d'appui = droite, la gauche tendue devant) ─────
const pistolHaut = corps({ h: [98, 70], t: 6, cD: [100, 108], cG: [126, 97], pG: [128, 88], mD: [134, 44], mG: [131, 45] });
const pistolBas = corps({ h: [93, 97], t: 42, cD: [100, 108], cG: [132, 94], pG: [134, 85], mD: [148, 66], mG: [145, 67] });

// ── 10. Chaise ────────────────────────────────────────────────────────────
// Dos à plat contre le mur, cuisses horizontales, tibias verticaux.
const chaise = corps({ h: [90, 89], cD: [110, 108], cG: [107, 108], mD: [101, 87], mG: [98, 87] });
const chaiseSouffle = { ...chaise, tete: [90, 40] as Pt, mainD: [102, 87] as Pt };

// ── 11. Mollets ───────────────────────────────────────────────────────────
const molletBas = debout(100);
const molletHaut = corps({
  h: [100, 61], cD: [101, 99], cG: [98, 99], pD: surPointe([101, 99]), pG: surPointe([98, 99]),
  mD: [102, 60], mG: [99, 60],
});
// Sur une jambe (appui droit) : pied gauche décollé derrière.
const pendG = (c: Pt): Pt => [c[0] + 3, c[1] + 8];
const molletUniBas = corps({ h: [100, 70], cD: [101, 108], cG: [88, 94], pG: pendG([88, 94]), mD: [102, 69], mG: [99, 69] });
const molletUniHaut = corps({
  h: [100, 61], cD: [101, 99], pD: surPointe([101, 99]), cG: [88, 85], pG: pendG([88, 85]), mD: [102, 60], mG: [99, 60],
});
// Sautés : petits rebonds sur la pointe des pieds.
const molletAir = decale(molletHaut, 0, -6);

// ── 12. Abduction debout (de face, la jambe gauche s'écarte) ──────────────
// De face : côté droit du personnage à gauche de l'écran (x < 100).
const faceDebout: Pose = {
  tete: [100, 20], epaule: [100, 34], hanche: [100, 70],
  coudeD: [84, 52], mainD: [92, 68], genouD: [97, 89], chevilleD: [96, 108], piedD: [90, 110],
  coudeG: [116, 52], mainG: [108, 68], genouG: [103, 89], chevilleG: [104, 108], piedG: [110, 110],
};
const abductionG: Pose = {
  ...faceDebout, tete: [97, 20], epaule: [98, 34],
  coudeD: [82, 52], mainD: [90, 68], genouD: [97, 89], chevilleD: [97, 108], piedD: [91, 110],
  genouG: [110, 87], chevilleG: [120, 104], piedG: [127, 104],
};
const abductionD = miroirFace(abductionG);

// ── 13. Équilibre unipodal (appui droit, genou gauche levé) ───────────────
const equilibre = (dx: number, bras: number): Pose => corps({
  h: [100 + dx, 70], t: dx * 0.8, cD: [101, 108], cG: [115 + dx, 88], pG: [122 + dx, 92],
  mD: [118, 58 + bras], mG: [80, 60 - bras],
});

// ── 14. Sauts sur une jambe (appui droit) ─────────────────────────────────
const unePatteSol = corps({ h: [100, 73], t: 8, cD: [102, 108], cG: [88, 92], pG: pendG([88, 92]), mD: [96, 64], mG: [114, 58] });
const unePatteAir = corps({
  h: [100, 64], t: 4, cD: [102, 101], pD: surPointe([102, 101]), cG: [88, 85], pG: pendG([88, 85]),
  mD: [118, 50], mG: [90, 60],
});

// ── 15. Bonds dans l'escalier (marche suggérée : pied avant posé à y ~96) ─
const marche: Pt = [125, 96];
const escalierBas = corps({ h: [106, 80], t: 18, cD: marche, pD: [134, 98], cG: [92, 108], pG: [99, 110], mD: [92, 78], mG: [128, 62] });
const escalierHaut = corps({ h: [123, 64], t: 6, cD: marche, pD: [134, 98], cG: [131, 82], pG: [136, 90], mD: [138, 52], mG: [110, 66] });

// ── 16. Burpees ───────────────────────────────────────────────────────────
const burpDebout = debout(100);
const burpAccroupi = corps({ h: [93, 94], t: 62, cD: [101, 108], cG: [98, 108], mD: [127, 108], mG: [124, 108] });
const burpPlanche = corps({ h: [95, 84], t: 76, cD: [61, 102], cG: [58, 102], pD: [64, 110], pG: [61, 110], mD: [128, 108], mG: [125, 108] });
const burpSaut = corps({
  h: [100, 62], cD: [101, 100], cG: [98, 100], pD: surPointe([101, 100]), pG: surPointe([98, 100]),
  mD: [124, 10], mG: [121, 11],
});

// ── 17. Saut étoile (de face) et saut groupé (profil) ─────────────────────
const etoileFerme: Pose = {
  ...faceDebout, coudeD: [95, 52], mainD: [94, 68], coudeG: [105, 52], mainG: [106, 68],
};
const etoileOuvert: Pose = {
  tete: [100, 16], epaule: [100, 30], hanche: [100, 64],
  coudeD: [86, 20], mainD: [73, 12], genouD: [90, 81], chevilleD: [81, 98], piedD: [76, 103],
  coudeG: [114, 20], mainG: [127, 12], genouG: [110, 81], chevilleG: [119, 98], piedG: [124, 103],
};
const groupeArme = corps({ h: [90, 86], t: 30, cD: [101, 108], cG: [98, 108], mD: [88, 84], mG: [86, 83] });
const groupeAir = corps({ h: [100, 64], t: 6, gD: [118, 58], cD: [106, 74], pD: [110, 82], gG: [115, 57], cG: [103, 73], pG: [107, 81], mD: [121, 57], mG: [118, 56] });

// ── Reconnaissance des intitulés ──────────────────────────────────────────
const n = sansAccent;
// Jamais les étirements (autre famille) ni le pont (déjà géré).
const horsJeu = (l: string) => /etir/.test(n(l)) || /\bpont\b/.test(n(l));
const si = (re: RegExp, sauf?: RegExp) => (l: string) => !horsJeu(l) && re.test(n(l)) && !(sauf && sauf.test(n(l)));
const estSquatSaute = si(/squat\w*\s+saut|jump\s*squat|squat\w*.*quart de tour|saut\w*\s+squat/);
const estPistol = si(/pistol/);
const estBulgare = si(/bulgar|split squat/);
const estSquat = si(/squat/);
const estFente = si(/fente|lunge/, /lateral|cote|croise|chasse/);
const estMollet = si(/mollet|pointes? de(s)? pied|calf|montees? (sur )?(la |les )?pointes?/);
const estSautJambe = si(/saut\w* sur (une |la )?(seule )?jambe|cloche.?pied|saut\w* unipod/);
const estEquilibre = si(/equilibre|unipodal/);
const estAbduction = si(/abduction/, /allonge|couche|au sol|sur le cote|quadrupedie|4 pattes/);
const estChaise = si(/\bchaise\b|wall sit/, /dip|triceps|pieds? sur|sur (une |la )?chaise|bulgar/);
// Sans charge (21/12/2026) : le dessin de la montée sur banc, mains le long du corps.
const estMonteeMarche = si(/(montee|monter)\w* (sur |de )?(la |une |un |le )?(marche|banc|box|caisse|step|chaise)|step.?up/, /bond|saut|escalier|haltere|kettle|lest|charge/);
const estStepDown = si(/step.?down|descente\w* (de |d.une |de la |du )?(marche|banc|step|box)/);
const estEscalier = si(/escalier|step.?up|montee de marche/);
const estBurpee = si(/burpee/);
const estEtoile = si(/etoile/, /planche|gainage|lateral/);
const estGroupe = si(/cabri|saut\w* groupe|tuck jump/);

// Variante gauche/droite d'un mouvement de profil dessiné pour la jambe droite.
const coteGD = (
  id: string, nom: string, test: (l: string) => boolean, poses: Pose[], sequence: [number, number, number][],
): Mouvement[] => [
  { id: `${id}-gauche`, nom: `${nom}, jambe gauche`, reconnait: (l) => test(l) && cote(l) === "G", poses: poses.map(miroirMembres), sequence, travail: "jambeG" },
  { id: `${id}-droite`, nom: `${nom}, jambe droite`, reconnait: (l) => test(l) && cote(l) === "D", poses, sequence, travail: "jambeD" },
];

const seqFente: [number, number, number][] = [[0, 0, 400], [1, 900, 400], [0, 800, 0]];

const avecMarche = (l: Mouvement[]): Mouvement[] => l.map((m) => ({ ...m, decor: MARCHE }));
const seqMontee: [number, number, number][] = [[0, 0, 300], [1, 800, 300], [0, 800, 0]];
// Step-down : debout sur la marche, on descend lentement l'autre pied toucher le sol.
const seqDescente: [number, number, number][] = [[0, 0, 300], [1, 1400, 150], [0, 700, 0]];

export const JAMBES: Mouvement[] = [
  // Les plus précis d'abord.
  ...avecMarche(coteGD("step-down", "Step-down", estStepDown, [stepHaut, stepBas], seqDescente)),
  { id: "step-down", nom: "Step-down", reconnait: estStepDown, decor: MARCHE, poses: [stepHaut, stepBas], sequence: seqDescente, travail: "jambeD" },
  ...avecMarche(coteGD("montee-marche", "Montée sur marche", estMonteeMarche, [stepBas, stepHaut], seqMontee)),
  { id: "montee-marche", nom: "Montée sur marche", reconnait: estMonteeMarche, decor: MARCHE, poses: [stepBas, stepHaut], sequence: seqMontee, travail: "jambeD" },
  {
    id: "squat-saute", nom: "Squat sauté", reconnait: estSquatSaute,
    poses: [squatHaut, sauteArme, sauteAir],
    sequence: [[0, 0, 200], [1, 450, 80], [2, 200, 90], [1, 230, 120], [0, 400, 0]],
  },
  ...coteGD("pistol-squat", "Pistol squat", estPistol, [pistolHaut, pistolBas], [[0, 0, 400], [1, 1400, 300], [0, 1000, 0]]),
  {
    id: "pistol-squat", nom: "Pistol squat", reconnait: estPistol,
    poses: [pistolHaut, pistolBas], sequence: [[0, 0, 400], [1, 1400, 300], [0, 1000, 0]],
  },
  ...coteGD("fente-bulgare", "Fente bulgare", estBulgare, [bulgareHaut, bulgareBas], [[0, 0, 300], [1, 1000, 300], [0, 900, 0]]),
  {
    id: "fente-bulgare", nom: "Fente bulgare", reconnait: estBulgare,
    poses: [bulgareHaut, bulgareBas], sequence: [[0, 0, 300], [1, 1000, 300], [0, 900, 0]],
  },
  {
    id: "squat-tempo", nom: "Squat tempo (3-1-1)",
    reconnait: (l) => estSquat(l) && /tempo|3\s*-\s*1\s*-\s*1|3\.1\.1/.test(n(l)),
    // 3 s de descente, 1 s en bas, 1 s de remontée.
    poses: [squatHaut, squatBas], sequence: [[0, 0, 400], [1, 3000, 1000], [0, 1000, 0]],
  },
  {
    id: "squat", nom: "Squat", reconnait: estSquat,
    poses: [squatHaut, squatBas], sequence: [[0, 0, 400], [1, 1100, 250], [0, 900, 0]],
  },
  {
    id: "fentes-sautees", nom: "Fentes sautées",
    reconnait: (l) => estFente(l) && /saut/.test(n(l)),
    poses: [fenteD, fenteAir, fenteG],
    sequence: [[0, 0, 150], [1, 250, 40], [2, 250, 200], [1, 250, 40], [0, 250, 50]],
  },
  {
    id: "fentes-marchees", nom: "Fentes marchées",
    reconnait: (l) => estFente(l) && /march|walking/.test(n(l)),
    poses: [fenteD, passageG, fenteG, passageD],
    sequence: [[0, 0, 300], [1, 700, 100], [2, 700, 300], [3, 700, 100], [0, 700, 0]],
  },
  {
    id: "fentes-rotation", nom: "Fentes avec rotation",
    reconnait: (l) => estFente(l) && /rotation/.test(n(l)),
    poses: [deboutAvant, fenteBrasDevant, fenteRotD, miroirMembres(fenteBrasDevant), fenteRotG],
    sequence: [[0, 0, 200], [1, 800, 100], [2, 600, 300], [1, 600, 0], [0, 700, 200], [3, 800, 100], [4, 600, 300], [3, 600, 0], [0, 700, 0]],
  },
  ...coteGD("fente-arriere", "Fente arrière", (l) => estFente(l) && /arriere|reverse/.test(n(l)), [deboutArriere, fenteD], seqFente),
  {
    id: "fente-arriere", nom: "Fentes arrière",
    reconnait: (l) => estFente(l) && /arriere|reverse/.test(n(l)),
    poses: [deboutArriere, fenteD, fenteG], sequence: [[0, 0, 300], [1, 900, 300], [0, 800, 300], [2, 900, 300], [0, 800, 0]],
  },
  ...coteGD("fente-avant", "Fente avant", estFente, [deboutAvant, fenteD], seqFente),
  {
    // « Fentes », « fentes avant », « fentes dynamiques » : on alterne les jambes.
    id: "fente-avant", nom: "Fentes avant", reconnait: estFente,
    poses: [deboutAvant, fenteD, fenteG], sequence: [[0, 0, 300], [1, 800, 250], [0, 700, 250], [2, 800, 250], [0, 700, 0]],
  },
  {
    id: "chaise", nom: "Chaise", reconnait: estChaise,
    poses: [chaise, chaiseSouffle], sequence: [[0, 0, 1000], [1, 900, 300], [0, 900, 0]],
  },
  // Mollets : sautés, puis sur une jambe, puis sur deux.
  {
    id: "mollets-sautes", nom: "Mollets sautés",
    reconnait: (l) => estMollet(l) && /saut/.test(n(l)),
    poses: [molletHaut, molletAir], sequence: [[0, 0, 60], [1, 160, 30], [0, 160, 0]],
  },
  ...coteGD("mollet-unipodal", "Mollet sur une jambe", estMollet, [molletUniBas, molletUniHaut], [[0, 0, 300], [1, 700, 400], [0, 900, 0]]),
  {
    id: "mollet-unipodal", nom: "Mollet sur une jambe",
    reconnait: (l) => estMollet(l) && /unipod|une jambe/.test(n(l)),
    poses: [molletUniBas, molletUniHaut], sequence: [[0, 0, 300], [1, 700, 400], [0, 900, 0]], travail: "jambeD",
  },
  {
    id: "mollets", nom: "Élévations des mollets", reconnait: estMollet,
    poses: [molletBas, molletHaut], sequence: [[0, 0, 300], [1, 700, 400], [0, 900, 0]],
  },
  ...coteGD("sauts-une-jambe", "Sauts sur une jambe", estSautJambe, [unePatteSol, unePatteAir], [[0, 0, 80], [1, 200, 40], [0, 200, 60]]),
  {
    id: "sauts-une-jambe", nom: "Sauts sur une jambe", reconnait: estSautJambe,
    poses: [unePatteSol, unePatteAir], sequence: [[0, 0, 80], [1, 200, 40], [0, 200, 60]], travail: "jambeD",
  },
  // Abduction de face : le miroir se fait aussi sur l'écran.
  {
    id: "abduction-debout-gauche", nom: "Abduction debout, jambe gauche", face: true,
    reconnait: (l) => estAbduction(l) && cote(l) === "G",
    poses: [faceDebout, abductionG], sequence: [[0, 0, 300], [1, 800, 400], [0, 800, 0]], travail: "jambeG",
  },
  {
    id: "abduction-debout-droite", nom: "Abduction debout, jambe droite", face: true,
    reconnait: (l) => estAbduction(l) && cote(l) === "D",
    poses: [faceDebout, abductionD], sequence: [[0, 0, 300], [1, 800, 400], [0, 800, 0]], travail: "jambeD",
  },
  {
    id: "abduction-debout", nom: "Abduction debout", face: true, reconnait: estAbduction,
    poses: [faceDebout, abductionG, abductionD],
    sequence: [[0, 0, 300], [1, 800, 400], [0, 800, 300], [2, 800, 400], [0, 800, 0]],
  },
  ...coteGD("equilibre-unipodal", "Équilibre unipodal", estEquilibre, [equilibre(0, 0), equilibre(-2, 4), equilibre(2, -3)], [[0, 0, 600], [1, 700, 200], [0, 600, 400], [2, 700, 200], [0, 600, 0]]),
  {
    id: "equilibre-unipodal", nom: "Équilibre unipodal", reconnait: estEquilibre,
    poses: [equilibre(0, 0), equilibre(-2, 4), equilibre(2, -3)], travail: "jambeD",
    sequence: [[0, 0, 600], [1, 700, 200], [0, 600, 400], [2, 700, 200], [0, 600, 0]],
  },
  {
    id: "bonds-escalier", nom: "Bonds dans l'escalier", reconnait: estEscalier,
    poses: [escalierBas, escalierHaut], sequence: [[0, 0, 250], [1, 350, 250], [0, 500, 0]],
  },
  {
    id: "burpees", nom: "Burpees", reconnait: estBurpee,
    poses: [burpDebout, burpAccroupi, burpPlanche, burpSaut],
    sequence: [[0, 0, 150], [1, 450, 80], [2, 300, 250], [1, 300, 80], [3, 320, 100], [0, 300, 0]],
  },
  {
    id: "saut-etoile", nom: "Saut étoile", face: true, reconnait: estEtoile,
    poses: [etoileFerme, etoileOuvert], sequence: [[0, 0, 120], [1, 260, 80], [0, 260, 0]],
  },
  {
    id: "saut-groupe", nom: "Saut groupé", reconnait: estGroupe,
    poses: [debout(100), groupeArme, groupeAir],
    sequence: [[0, 0, 150], [1, 350, 60], [2, 230, 100], [1, 230, 150], [0, 400, 0]],
  },
];
