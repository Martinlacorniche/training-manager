// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements/halteres.ts — garder les deux identiques.
import { type Mouvement, type Pose, type Pt, type Membre, sansAccent, cote, miroirMembres } from "./base";

// ─────────────────────────────────────────────────────────────────────────
// Famille « haltères / kettlebell à la maison » : développés, écartés,
// rowings, curls, triceps, soulevés de terre, goblet squat, swing…
// Même bonhomme que les jambes (~90 de haut, profil tourné vers la droite,
// côté proche = droit). On place tronc, mains et chevilles ; genoux et
// coudes sont calculés à partir des longueurs des segments (sauf quand la
// vue de profil raccourcit le bras : on les impose alors).
// Ces mouvements passent AVANT les familles au poids du corps : un
// mouvement qui existe sans charge (squat, fente, pont) n'est pris ici que
// si l'intitulé parle de la charge. La barre, la poulie, la machine : famille salle.
// ─────────────────────────────────────────────────────────────────────────

const RAD = Math.PI / 180;
const L = { tronc: 34, tete: 14, cuisse: 20, tibia: 19.5, bras: 18, avantBras: 16 };
const rond = ([x, y]: Pt): Pt => [Math.round(x), Math.round(y)];
const arrondi = (p: Pose): Pose => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, rond(v as Pt)])) as Pose;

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

// Une silhouette libre : épaule et hanche placées, tête dans le prolongement
// du tronc (ou imposée), coudes/genoux calculés (ou imposés).
type Libre = {
  e: Pt; h: Pt; tete?: Pt;
  mD: Pt; mG?: Pt; cD: Pt; cG?: Pt; pD?: Pt; pG?: Pt;
  coD?: Pt; coG?: Pt; gD?: Pt; gG?: Pt;
  sensCoude?: 1 | -1; sensGenou?: 1 | -1;
  loin?: Pt;   // décalage du côté éloigné quand on ne le donne pas (défaut : [3, −2])
};
const aPlat = (c: Pt): Pt => [c[0] + 9, c[1] + 2];
function libre(s: Libre): Pose {
  const [lx, ly] = s.loin ?? [3, -2];
  const lo = (p: Pt): Pt => [p[0] + lx, p[1] + ly];
  const dx = s.e[0] - s.h[0], dy = s.e[1] - s.h[1], n = Math.hypot(dx, dy) || 1;
  const tete = s.tete ?? [s.e[0] + (dx / n) * L.tete, s.e[1] + (dy / n) * L.tete];
  const mG = s.mG ?? lo(s.mD), cG = s.cG ?? lo(s.cD);
  const sc = s.sensCoude ?? -1, sg = s.sensGenou ?? 1;
  return arrondi({
    tete, epaule: s.e, hanche: s.h,
    coudeD: s.coD ?? articule(s.e, s.mD, L.bras, L.avantBras, sc), mainD: s.mD,
    genouD: s.gD ?? articule(s.h, s.cD, L.cuisse, L.tibia, sg), chevilleD: s.cD, piedD: s.pD ?? aPlat(s.cD),
    coudeG: s.coG ?? articule(s.e, mG, L.bras, L.avantBras, sc), mainG: mG,
    genouG: s.gG ?? articule(s.h, cG, L.cuisse, L.tibia, sg), chevilleG: cG, piedG: s.pG ?? aPlat(cG),
  });
}

// Debout ou penché : la hanche, l'inclinaison du tronc (°), chevilles, mains.
type Spec = {
  h: Pt; t?: number; cD: Pt; cG: Pt; pD?: Pt; pG?: Pt; mD: Pt; mG: Pt;
  gD?: Pt; gG?: Pt; coD?: Pt; coG?: Pt; teteT?: number;
};
function corps(s: Spec): Pose {
  const t = (s.t ?? 0) * RAD, tt = (s.teteT ?? (s.t ?? 0) * 0.8) * RAD;
  const epaule: Pt = [s.h[0] + L.tronc * Math.sin(t), s.h[1] - L.tronc * Math.cos(t)];
  const tete: Pt = [epaule[0] + L.tete * Math.sin(tt), epaule[1] - L.tete * Math.cos(tt)];
  return arrondi({
    tete, epaule, hanche: s.h,
    coudeD: s.coD ?? articule(epaule, s.mD, L.bras, L.avantBras, -1), mainD: s.mD,
    genouD: s.gD ?? articule(s.h, s.cD, L.cuisse, L.tibia, 1), chevilleD: s.cD, piedD: s.pD ?? aPlat(s.cD),
    coudeG: s.coG ?? articule(epaule, s.mG, L.bras, L.avantBras, -1), mainG: s.mG,
    genouG: s.gG ?? articule(s.h, s.cG, L.cuisse, L.tibia, 1), chevilleG: s.cG, piedG: s.pG ?? aPlat(s.cG),
  });
}
// L'épaule d'un tronc incliné de t° depuis la hanche h.
const epauleDe = (h: Pt, t: number): Pt => [h[0] + L.tronc * Math.sin(t * RAD), h[1] - L.tronc * Math.cos(t * RAD)];
// La main d'un bras tendu qui pend sous l'épaule.
const pend = (e: Pt, dx = 1): Pt => [e[0] + dx, e[1] + 33];

// Vue de face : on inverse gauche/droite ET on retourne le dessin autour de x = 100.
const miroirFace = (p: Pose): Pose => {
  const m = miroirMembres(p);
  return Object.fromEntries(Object.entries(m).map(([k, [x, y]]) => [k, [200 - x, y]])) as Pose;
};

// ── Debout, bras le long du corps (haltères aux mains) ────────────────────
const debout = (x = 100): Pose => corps({ h: [x, 70], cD: [x + 1, 108], cG: [x - 2, 108], mD: [x + 2, 69], mG: [x - 1, 69] });

// ── Décors ────────────────────────────────────────────────────────────────
type Trait = [number, number, number, number];
// Banc plat : plateau en y, pieds jusqu'au sol.
const banc = (x1: number, x2: number, y: number): Trait[] => [[x1, y, x2, y], [x1 + 6, y, x1 + 6, 110], [x2 - 6, y, x2 - 6, 110]];

// ── 1. Développé couché (sur banc) ────────────────────────────────────────
// Allongé sur le banc (plateau y 82), tête à gauche, pieds à plat au sol.
// En bas, le coude descend sous le niveau du banc (bras raccourci de profil),
// l'avant-bras vertical ; en haut, bras tendus à la verticale des épaules.
const BANC_COUCHE = banc(34, 112, 82);
const couche = (mD: Pt, coD?: Pt, dy = 0): Pose => libre({
  e: [60, 75 + dy], h: [94, 75 + dy], tete: [45, 73 + dy],
  cD: [108, 107], cG: [111, 106], sensGenou: 1,
  mD, coD, mG: [mD[0] + 3, mD[1] - 1], coG: coD ? [coD[0] + 3, coD[1] - 1] : undefined,
});
const coucheHaut = couche([61, 42], [61, 58]);
const coucheBas = couche([63, 62], [58, 86]);
// Au sol (floor press) : les coudes touchent le sol en bas.
const sol = (mD: Pt, coD: Pt): Pose => libre({
  e: [52, 103], h: [86, 104], tete: [36, 101],
  cD: [114, 107], cG: [117, 106], sensGenou: 1,
  mD, coD, mG: [mD[0] + 3, mD[1] - 1], coG: [coD[0] + 3, coD[1] - 1],
});
const solHaut = sol([53, 70], [53, 86]);
const solBas = sol([53, 84], [47, 104]);

// ── 2. Écarté couché : bras presque tendus qui s'ouvrent jusqu'au niveau du
// banc (de profil, les mains descendent de part et d'autre du buste).
const ecarteHaut = couche([62, 43], [59, 59]);
const ecarteBas = couche([63, 100], [60, 86]);

// ── 3. Pull-over : un haltère tenu à deux mains au-dessus de la poitrine,
// qui passe derrière la tête, bras presque tendus.
const pullHaut = couche([62, 43], [60, 59]);
const pullBas = couche([27, 79], [43, 74]);

// ── 4. Développé épaules (de face, assis sur un banc) ─────────────────────
// De face : côté droit du personnage à gauche de l'écran.
const BANC_FACE: Trait[] = [[76, 88, 124, 88], [80, 88, 80, 110], [120, 88, 120, 110]];
const assisFace = (bras: { coD: Pt; mD: Pt }): Pose => {
  const p: Pose = {
    tete: [100, 36], epaule: [100, 50], hanche: [100, 84],
    coudeD: bras.coD, mainD: bras.mD, genouD: [89, 92], chevilleD: [88, 108], piedD: [82, 110],
    coudeG: [200 - bras.coD[0], bras.coD[1]], mainG: [200 - bras.mD[0], bras.mD[1]], genouG: [111, 92], chevilleG: [112, 108], piedG: [118, 110],
  };
  return p;
};
const devEpBas = assisFace({ coD: [76, 56], mD: [78, 36] });
const devEpHaut = assisFace({ coD: [84, 30], mD: [88, 12] });

// ── 5. Élévations latérales (de face, debout) ─────────────────────────────
const faceDebout = (coD: Pt, mD: Pt): Pose => ({
  tete: [100, 22], epaule: [100, 36], hanche: [100, 70],
  coudeD: coD, mainD: mD, genouD: [96, 89], chevilleD: [94, 108], piedD: [88, 110],
  coudeG: [200 - coD[0], coD[1]], mainG: [200 - mD[0], mD[1]], genouG: [104, 89], chevilleG: [106, 108], piedG: [112, 110],
});
const latBas = faceDebout([88, 53], [92, 68]);
const latHaut = faceDebout([78, 38], [61, 40]);
// Élévations frontales (profil) : bras tendus du bas jusqu'à l'horizontale.
const frontBas = debout(100);
const frontHaut = corps({ h: [100, 70], cD: [101, 108], cG: [98, 108], mD: [134, 37], mG: [131, 38] });
// Oiseau (de face, buste penché) : bras qui pendent, puis s'ouvrent en T.
const oiseauFace = (coD: Pt, mD: Pt): Pose => ({
  tete: [100, 46], epaule: [100, 52], hanche: [100, 68],
  coudeD: coD, mainD: mD, genouD: [93, 88], chevilleD: [94, 108], piedD: [88, 110],
  coudeG: [200 - coD[0], coD[1]], mainG: [200 - mD[0], mD[1]], genouG: [107, 88], chevilleG: [106, 108], piedG: [112, 110],
});
const oiseauBas = oiseauFace([92, 68], [95, 84]);
const oiseauHaut = oiseauFace([80, 54], [63, 56]);

// ── 6. Rowing un bras (tirage bûcheron) : genou et main gauches sur un banc
// bas, pied droit au sol, dos plat ; le bras droit tire l'haltère vers la hanche.
const BANC_ROW = banc(52, 132, 92);
const rowUn = (mD: Pt, coD?: Pt): Pose => libre({
  e: [114, 57], h: [81, 68], tete: [128, 53],
  mD, coD, mG: [118, 89], coG: [117, 73],
  cD: [90, 107], pD: [99, 109], gG: [80, 89], cG: [61, 90], pG: [54, 94],
});
const rowUnBas = rowUn([116, 90]);
const rowUnHaut = rowUn([101, 64], [100, 48]);
// Rowing buste penché, deux haltères : charnière de hanche, genoux fléchis.
const H_PENCHE: Pt = [88, 73];
const E_PENCHE = epauleDe(H_PENCHE, 62);
const pencheBas = corps({ h: H_PENCHE, t: 62, teteT: 58, cD: [101, 108], cG: [98, 108], mD: pend(E_PENCHE), mG: pend(E_PENCHE, -2) });
const pencheHaut = corps({
  h: H_PENCHE, t: 62, teteT: 58, cD: [101, 108], cG: [98, 108],
  mD: [E_PENCHE[0] - 14, E_PENCHE[1] + 8], mG: [E_PENCHE[0] - 17, E_PENCHE[1] + 7], coD: [E_PENCHE[0] - 15, E_PENCHE[1] - 9], coG: [E_PENCHE[0] - 18, E_PENCHE[1] - 10],
});

// ── 7. Renegade row : planche bras tendus, mains sur les haltères ; le bras
// droit tire, l'autre reste en appui. (Échelle des pompes.)
const renegade = (mD: Pt, coD?: Pt): Pose => {
  const e: Pt = [48, 60], h: Pt = [100, 80];
  return libre({
    e, h, tete: [35, 57],
    mD, coD: coD ?? [48, 82], mG: [51, 104], coG: [51, 82],
    cD: [165, 100], pD: [170, 108], cG: [168, 98], pG: [173, 106],
    gD: [133, 90], gG: [136, 88],
  });
};
const renegadeBas = renegade([48, 104]);
const renegadeHaut = renegade([66, 74], [72, 50]);

// ── 8. Curl (biceps / marteau) : coude fixe le long du corps ──────────────
const curlBas = debout(100);
const curlHaut = corps({ h: [100, 70], cD: [101, 108], cG: [98, 108], mD: [111, 40], mG: [108, 41], coD: [101, 54], coG: [98, 54] });

// ── 9. Triceps ─────────────────────────────────────────────────────────────
// Extension nuque, assis sur un banc : coudes pointés vers le ciel, l'haltère
// descend derrière la tête puis remonte bras tendus.
const BANC_ASSIS = banc(70, 118, 93);
const assisProfil = (mD: Pt, coD: Pt): Pose => libre({
  e: [98, 54], h: [96, 88], tete: [100, 40],
  cD: [118, 107], cG: [115, 106], gD: [116, 88], gG: [113, 87],
  mD, coD, mG: [mD[0] - 1, mD[1] + 1], coG: [coD[0] - 1, coD[1] + 1],
});
const nuqueBas = assisProfil([88, 46], [106, 36]);
const nuqueHaut = assisProfil([104, 14], [104, 30]);
// Kickback : buste penché, bras collé au tronc, l'avant-bras passe de la
// verticale à l'horizontale vers l'arrière.
const H_KICK: Pt = [86, 74];
const kickBas = corps({ h: H_KICK, t: 68, teteT: 62, cD: [101, 108], cG: [98, 108], mD: [104, 82], mG: [101, 81], coD: [104, 66], coG: [101, 65] });
const kickHaut = { ...kickBas, mainD: [88, 67] as Pt, mainG: [85, 66] as Pt };

// ── 10. Haussements d'épaules ─────────────────────────────────────────────
const shrugBas = debout(100);
const shrugHaut: Pose = { ...shrugBas, epaule: [100, 31], coudeD: [101, 48], mainD: [102, 64], coudeG: [98, 48], mainG: [99, 64] };

// ── 11. Soulevé de terre roumain : jambes presque tendues, les fesses
// partent en arrière, dos plat, les haltères glissent le long des jambes.
const H_RDL: Pt = [86, 72];
const E_RDL = epauleDe(H_RDL, 72);
const rdlHaut = debout(100);
const rdlBas = corps({ h: H_RDL, t: 72, teteT: 66, cD: [101, 108], cG: [98, 108], mD: [E_RDL[0] + 1, E_RDL[1] + 33], mG: [E_RDL[0] - 2, E_RDL[1] + 32] });
// Sur une jambe (appui droit) : la jambe gauche part en arrière, dans le
// prolongement du buste.
const unijambe = (t: number, h: Pt): Pose => {
  const e = epauleDe(h, t);
  const ux = -Math.sin(t * RAD), uy = Math.cos(t * RAD);   // direction opposée au tronc
  const cG: Pt = [h[0] + ux * 38, h[1] + uy * 38];
  return corps({
    h, t, teteT: t * 0.85, cD: [101, 108], cG, pG: [cG[0] + 2, cG[1] + 9],
    gG: [h[0] + ux * 20, h[1] + uy * 20],
    mD: [e[0] + 1, e[1] + 32], mG: [e[0] - 2, e[1] + 31],
  });
};
const sdtUniHaut = corps({ h: [100, 70], cD: [101, 108], cG: [93, 103], pG: [99, 109], mD: [102, 69], mG: [99, 69] });
const sdtUniBas = unijambe(78, [98, 70]);

// ── 12. Goblet squat : l'haltère tenu contre la poitrine, buste droit ─────
const gobletHaut = corps({ h: [100, 70], cD: [101, 108], cG: [98, 108], mD: [110, 50], mG: [110, 50], coD: [106, 64], coG: [104, 64] });
const gobletBas = (() => {
  const h: Pt = [85, 92], e = epauleDe(h, 26);
  return corps({ h, t: 26, teteT: 18, cD: [101, 108], cG: [98, 108], mD: [e[0] + 11, e[1] + 10], mG: [e[0] + 11, e[1] + 10], coD: [e[0] + 9, e[1] + 25], coG: [e[0] + 7, e[1] + 25] });
})();

// ── 13. Fentes et squat haltères : bras le long du corps ──────────────────
const fenteSpec = { h: [106, 86] as Pt, cD: [126, 108] as Pt, cG: [84, 101] as Pt, pG: [91, 108] as Pt };
const fenteD = corps({ ...fenteSpec, mD: [108, 87], mG: [105, 86] });
const fenteG = miroirMembres(fenteD);
const squatBas = (() => {
  const h: Pt = [85, 91], e = epauleDe(h, 34);
  return corps({ h, t: 34, cD: [101, 108], cG: [98, 108], mD: [e[0] + 1, e[1] + 32], mG: [e[0] - 2, e[1] + 31] });
})();

// ── 14. Montée sur banc (step-up), pied droit sur la marche ───────────────
export const MARCHE: Trait[] = [[112, 97, 150, 97], [116, 97, 116, 110], [146, 97, 146, 110]];
export const stepBas = corps({ h: [104, 76], t: 14, cD: [124, 95], pD: [133, 96], cG: [96, 108], mD: [110, 76], mG: [107, 76] });
export const stepHaut = corps({ h: [124, 58], t: 18, cD: [125, 95], pD: [134, 96], cG: [141, 78], pG: [147, 84], gG: [143, 61], mD: [132, 58], mG: [129, 58] });

// ── 15. Hip thrust : haut du dos sur le banc, pieds à plat, le bassin monte
// jusqu'à aligner épaules, hanches et genoux (tibias verticaux).
const BANC_THRUST = banc(14, 62, 92);
const thrust = (h: Pt, e: Pt, tete: Pt, charge: boolean): Pose => libre({
  e, h, tete,
  cD: [116, 107], cG: [120, 106], sensGenou: 1,
  mD: charge ? [h[0] + 1, h[1] - 7] : [34, 88], mG: charge ? [h[0] + 3, h[1] - 8] : [37, 87],
  sensCoude: charge ? 1 : -1,
});
const thrustBas = (c: boolean) => thrust([86, 103], [58, 85], [47, 76], c);
const thrustHaut = (c: boolean) => thrust([92, 84], [59, 85], [46, 82], c);

// ── 16. Swing kettlebell : charnière de hanche, la kettlebell passe entre
// les jambes puis monte bras tendus à hauteur d'épaules.
const H_SWING: Pt = [84, 80];
const E_SWING = epauleDe(H_SWING, 58);
const swingBas = corps({ h: H_SWING, t: 58, teteT: 50, cD: [104, 108], cG: [101, 108], mD: [E_SWING[0] - 18, E_SWING[1] + 28], mG: [E_SWING[0] - 18, E_SWING[1] + 28] });
const swingHaut = corps({ h: [100, 70], t: -3, teteT: 0, cD: [104, 108], cG: [101, 108], mD: [132, 40], mG: [132, 40] });

// ── 17. Thruster : front squat haltères aux épaules, puis poussée au-dessus
// de la tête en se relevant.
const thrusterBas = (() => {
  const h: Pt = [85, 92], e = epauleDe(h, 28);
  return corps({ h, t: 28, teteT: 20, cD: [101, 108], cG: [98, 108], mD: [e[0] + 8, e[1] - 2], mG: [e[0] + 6, e[1] - 3], coD: [e[0] + 10, e[1] + 14], coG: [e[0] + 8, e[1] + 13] });
})();
const thrusterHaut = corps({ h: [100, 70], cD: [101, 108], cG: [98, 108], mD: [104, 10], mG: [101, 11], coD: [104, 23], coG: [101, 24] });

// ── 18. Marche du fermier : pas de marche, haltères lourds le long du corps ─
const pas = (avant: "D" | "G"): Pose => {
  const p = corps({ h: [100, 71], cD: [112, 107], cG: [88, 104], pG: [95, 110], mD: [101, 70], mG: [98, 70] });
  return avant === "D" ? p : miroirMembres(p);
};
const fermierMilieu = corps({ h: [100, 69], cD: [101, 108], cG: [94, 99], pG: [101, 105], mD: [101, 68], mG: [98, 68] });

// ── Reconnaissance des intitulés ──────────────────────────────────────────
const n = sansAccent;
// La barre, la poulie, les machines : famille salle ; les étirements : ailleurs.
const horsJeu = (l: string) => /barre|poulie|machine|presse|smith|\betir|elastique|\bbande\b/.test(n(l));
// L'intitulé parle d'une charge.
const charge = (l: string) =>
  /halt|dumb ?bell|\bdb\b|kettle|\bkb\b|\bktl\b|goblet|\d+ ?kg\b|leste|\bcharge|avec (le|la|les|un|une|des) poids/.test(n(l));
const si = (re: RegExp, sauf?: RegExp) => (l: string) => !horsJeu(l) && re.test(n(l)) && !(sauf && sauf.test(n(l)));
const estFloor = si(/floor ?press|developpe\w* (couche|allonge)?\s*au sol/);
const estCouche = si(/developpe\w* couche|bench ?press|chest ?press/);
const estEcarte = si(/ecarte|\bfly\b|flyes?\b|butterfly/, /reverse|invers|oiseau|posterieur|jambe|pec ?deck/);
const estPullOver = si(/pull.?over/);
const estDevEpaules = si(/developpe\w* (militaire|epaules?|arnold|nuque|assis)|shoulder ?press|overhead ?press|\barnold\b|military/);
const estLaterale = si(/elevations? laterales?|lateral raises?/, /jambe|mollet|gainage|planche/);
const estFrontale = si(/elevations? frontales?|front raises?/, /jambe/);
const estOiseau = si(/oiseau|elevations? posterieures?|reverse fly|rear delt/);
const estRenegade = si(/renegade/);
const estRowUn = si(/bucheron|one.?arm.?row|rowing (a |un |d.un )?(un )?bras|tirage (a |un )?un bras|single.?arm.?row|rowing unilateral|kroc/, /invers/);
const estRowPenche = si(/rowing|bent.?over.?row|tirage (buste )?penche|\brow\b/, /invers|rameur|assis|elasti|bande|renegade/);
const estCurl = si(/\bcurls?\b|flexion (des )?biceps/, /leg|ischio|nordic|jambe|poignet/);
const estMarteau = (l: string) => estCurl(l) && /marteau|hammer/.test(n(l));
const estNuque = si(/(extension|triceps).{0,20}(nuque|derriere la tete|au.dessus|overhead)|french press|barre au front|skull/);
const estKickback = si(/kick.?back/, /fess|glute|quadrup|4 pattes|donkey|jambe/);
const estExtTriceps = si(/extensions? (des |du )?triceps|triceps/, /dips?\b|pompe/);
const estShrug = si(/shrug|haussements? (d.|des )?epaules?/);
const estSdtUni = si(/single.?leg (rdl|deadlift)|(souleve|sdt|rdl|deadlift).*(une jambe|unilat|unipod|single)|(une jambe|unilat).*(souleve|rdl)/);
const estSdt = si(/souleve\w* de terre|\bsdt\b|\brdl\b|deadlift/);
const estGoblet = si(/goblet/);
const estSwing = si(/swing/, /jambe|leg|bras|arm\b/);
const estThruster = si(/thruster/);
const estFermier = si(/fermier|farmer/);
const estStep = si(/step.?up|montee\w* (sur|de) (banc|box|caisse|marche|chaise|step)/, /escalier|bond/);
const estHipThrust = si(/hip.?thrust/);
const estFenteCharge = (l: string) => si(/fente|lunge/, /lateral|cote|croise|chasse|saut/)(l) && charge(l);
const estSquatCharge = (l: string) => si(/squat/, /saut|jump|pistol|bulgar|split/)(l) && charge(l);

// Variantes gauche/droite d'un mouvement dessiné pour le côté droit (profil).
type Seq = [number, number, number][];
type Extra = Partial<Pick<Mouvement, "charge" | "decor" | "ancre">>;
const coteGD = (
  id: string, nom: string, membre: "jambe" | "bras", test: (l: string) => boolean, poses: Pose[], sequence: Seq, extra: Extra,
): Mouvement[] => [
  { id: `${id}-gauche`, nom: `${nom}, ${membre} gauche`, reconnait: (l) => test(l) && cote(l) === "G", poses: poses.map(miroirMembres), sequence, travail: `${membre}G` as Membre, ...extra },
  { id: `${id}-droite`, nom: `${nom}, ${membre} droit${membre === "jambe" ? "e" : ""}`, reconnait: (l) => test(l) && cote(l) === "D", poses, sequence, travail: `${membre}D` as Membre, ...extra },
];

const seqPousse: Seq = [[0, 0, 300], [1, 900, 200], [0, 900, 0]];
const seqTire: Seq = [[0, 0, 300], [1, 700, 400], [0, 900, 0]];

export const HALTERES: Mouvement[] = [
  // ── Allongé : développés, écarté, pull-over ──
  {
    id: "floor-press", nom: "Développé couché au sol", reconnait: estFloor, charge: "halteres",
    poses: [solHaut, solBas], sequence: [[0, 0, 300], [1, 1000, 200], [0, 800, 0]],
  },
  {
    id: "developpe-couche-halteres", nom: "Développé couché haltères", reconnait: estCouche, charge: "halteres",
    poses: [coucheHaut, coucheBas], sequence: [[0, 0, 300], [1, 1000, 200], [0, 800, 0]], decor: BANC_COUCHE,
  },
  {
    id: "ecarte-couche", nom: "Écarté couché", reconnait: estEcarte, charge: "halteres",
    poses: [ecarteHaut, ecarteBas], sequence: [[0, 0, 300], [1, 1100, 200], [0, 900, 0]], decor: BANC_COUCHE,
  },
  {
    id: "pull-over", nom: "Pull-over", reconnait: estPullOver, charge: "haltere",
    poses: [pullHaut, pullBas], sequence: [[0, 0, 300], [1, 1200, 200], [0, 1000, 0]], decor: BANC_COUCHE,
  },
  // ── Épaules ──
  {
    id: "developpe-epaules", nom: "Développé épaules", reconnait: estDevEpaules, charge: "halteres", face: true,
    poses: [devEpBas, devEpHaut], sequence: seqPousse, decor: BANC_FACE,
  },
  {
    id: "elevations-laterales", nom: "Élévations latérales", reconnait: estLaterale, charge: "halteres", face: true,
    poses: [latBas, latHaut], sequence: seqTire,
  },
  {
    id: "elevations-frontales", nom: "Élévations frontales", reconnait: estFrontale, charge: "halteres",
    poses: [frontBas, frontHaut], sequence: seqTire,
  },
  {
    id: "oiseau", nom: "Oiseau", reconnait: estOiseau, charge: "halteres", face: true,
    poses: [oiseauBas, oiseauHaut], sequence: seqTire,
  },
  // ── Dos ──
  {
    id: "renegade-row", nom: "Renegade row", reconnait: estRenegade, charge: "halteres",
    poses: [renegadeBas, renegadeHaut, miroirMembres(renegadeBas), miroirMembres(renegadeHaut)],
    sequence: [[0, 0, 300], [1, 600, 250], [0, 600, 250], [2, 150, 0], [3, 600, 250], [2, 600, 250], [0, 150, 0]],
  },
  ...coteGD("rowing-un-bras", "Rowing un bras", "bras", estRowUn, [rowUnBas, rowUnHaut], seqTire, { charge: "haltere", decor: BANC_ROW }),
  {
    id: "rowing-un-bras", nom: "Rowing un bras", reconnait: estRowUn, charge: "haltere", decor: BANC_ROW,
    poses: [rowUnBas, rowUnHaut], sequence: seqTire, travail: "brasD",
  },
  {
    id: "rowing-penche", nom: "Rowing buste penché", reconnait: estRowPenche, charge: "halteres",
    poses: [pencheBas, pencheHaut], sequence: seqTire,
  },
  // ── Bras ──
  {
    id: "curl-marteau", nom: "Curl marteau", reconnait: estMarteau, charge: "halteres",
    poses: [curlBas, curlHaut], sequence: seqTire,
  },
  {
    id: "curl-biceps", nom: "Curl biceps", reconnait: estCurl, charge: "halteres",
    poses: [curlBas, curlHaut], sequence: seqTire,
  },
  {
    id: "extension-triceps-nuque", nom: "Extension triceps nuque", reconnait: estNuque, charge: "haltere", decor: BANC_ASSIS,
    poses: [nuqueBas, nuqueHaut], sequence: seqPousse, travail: "brasD",
  },
  {
    id: "kickback-triceps", nom: "Kickback triceps", reconnait: estKickback, charge: "halteres",
    poses: [kickBas, kickHaut], sequence: seqTire,
  },
  {
    // « Extension triceps » sans autre précision : la version nuque.
    id: "extension-triceps", nom: "Extension triceps", reconnait: estExtTriceps, charge: "haltere", decor: BANC_ASSIS,
    poses: [nuqueBas, nuqueHaut], sequence: seqPousse, travail: "brasD",
  },
  {
    id: "shrugs", nom: "Haussements d'épaules", reconnait: estShrug, charge: "halteres",
    poses: [shrugBas, shrugHaut], sequence: [[0, 0, 300], [1, 500, 500], [0, 700, 0]],
  },
  // ── Jambes et chaîne arrière ──
  ...coteGD("souleve-de-terre-une-jambe", "Soulevé de terre sur une jambe", "jambe", estSdtUni, [sdtUniHaut, sdtUniBas], [[0, 0, 300], [1, 1100, 250], [0, 900, 0]], { charge: "halteres" }),
  {
    id: "souleve-de-terre-une-jambe", nom: "Soulevé de terre sur une jambe", reconnait: estSdtUni, charge: "halteres",
    poses: [sdtUniHaut, sdtUniBas, miroirMembres(sdtUniHaut), miroirMembres(sdtUniBas)],
    sequence: [[0, 0, 300], [1, 1100, 250], [0, 900, 300], [2, 300, 0], [3, 1100, 250], [2, 900, 300], [0, 300, 0]],
  },
  {
    id: "souleve-de-terre-roumain-halteres", nom: "Soulevé de terre roumain", reconnait: estSdt, charge: "halteres",
    poses: [rdlHaut, rdlBas], sequence: [[0, 0, 300], [1, 1100, 200], [0, 900, 0]],
  },
  {
    id: "goblet-squat", nom: "Goblet squat", reconnait: estGoblet, charge: "haltere",
    poses: [gobletHaut, gobletBas], sequence: [[0, 0, 300], [1, 1100, 250], [0, 900, 0]],
  },
  {
    id: "thruster", nom: "Thruster", reconnait: estThruster, charge: "halteres",
    poses: [thrusterBas, thrusterHaut], sequence: [[0, 0, 250], [1, 700, 250], [0, 900, 0]],
  },
  {
    id: "swing-kettlebell", nom: "Swing kettlebell", reconnait: estSwing, charge: "kettlebell",
    poses: [swingBas, swingHaut], sequence: [[0, 0, 80], [1, 550, 120], [0, 550, 0]],
  },
  ...coteGD("step-up", "Montée sur banc", "jambe", estStep, [stepBas, stepHaut], [[0, 0, 300], [1, 800, 300], [0, 800, 0]], { charge: "halteres", decor: MARCHE }),
  {
    id: "step-up", nom: "Montée sur banc", reconnait: estStep, charge: "halteres", decor: MARCHE,
    poses: [stepBas, stepHaut, miroirMembres(stepBas), miroirMembres(stepHaut)],
    sequence: [[0, 0, 300], [1, 800, 300], [0, 800, 200], [2, 200, 0], [3, 800, 300], [2, 800, 200], [0, 200, 0]],
  },
  {
    id: "hip-thrust-halteres", nom: "Hip thrust lesté", reconnait: (l) => estHipThrust(l) && charge(l), charge: "haltere", decor: BANC_THRUST,
    poses: [thrustBas(true), thrustHaut(true)], sequence: [[0, 0, 300], [1, 800, 600], [0, 900, 0]],
  },
  {
    id: "hip-thrust-sans-charge", nom: "Hip thrust", reconnait: estHipThrust, decor: BANC_THRUST,
    poses: [thrustBas(false), thrustHaut(false)], sequence: [[0, 0, 300], [1, 800, 600], [0, 900, 0]],
  },
  ...coteGD("fente-halteres", "Fente haltères", "jambe", estFenteCharge, [debout(100), fenteD], [[0, 0, 300], [1, 900, 300], [0, 800, 0]], { charge: "halteres" }),
  {
    id: "fentes-halteres", nom: "Fentes haltères", reconnait: estFenteCharge, charge: "halteres",
    poses: [debout(100), fenteD, fenteG], sequence: [[0, 0, 300], [1, 900, 250], [0, 800, 250], [2, 900, 250], [0, 800, 0]],
  },
  {
    id: "squat-halteres", nom: "Squat haltères", reconnait: estSquatCharge, charge: "halteres",
    poses: [debout(100), squatBas], sequence: [[0, 0, 300], [1, 1100, 250], [0, 900, 0]],
  },
  {
    id: "marche-fermier", nom: "Marche du fermier", reconnait: estFermier, charge: "halteres",
    poses: [pas("D"), fermierMilieu, pas("G"), miroirMembres(fermierMilieu)],
    sequence: [[0, 0, 0], [1, 350, 0], [2, 350, 0], [3, 350, 0], [0, 350, 0]],
  },
];

