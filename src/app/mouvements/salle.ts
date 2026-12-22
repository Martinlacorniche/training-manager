// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements/salle.ts — garder les deux identiques.
import { type Mouvement, type Pose, type Pt, sansAccent } from "./base";

// ─────────────────────────────────────────────────────────────────────────
// Famille « salle » : barre, machines, poulies, barres de traction.
// Vue de profil, le personnage regarde vers la droite (allongé : tête à
// gauche). Même méthode que jambes.ts : on place la hanche, l'inclinaison du
// tronc, les chevilles et les mains ; genoux et coudes sont calculés à partir
// des longueurs des segments (proportions du bonhomme « sautille », ~90 de
// haut). `k` agrandit ou réduit tout le bonhomme quand la scène l'exige
// (allongé : un peu plus grand ; bras au-dessus de la tête : un peu plus petit).
// La barre est vue par le bout : un disque de rayon 11 aux mains (au sol, son
// centre est donc à y ≈ 99).
// ─────────────────────────────────────────────────────────────────────────

const RAD = Math.PI / 180;
export const L = { tronc: 34, tete: 14, cuisse: 20, tibia: 19.5, bras: 18, avantBras: 16 };
export const rond = ([x, y]: Pt): Pt => [Math.round(x), Math.round(y)];

// Articulation intermédiaire (genou, coude) entre a et b, segments l1 et l2.
// sens +1 : du côté (uy, −ux) — genou devant quand la jambe descend ;
// sens −1 : de l'autre côté — coude derrière quand le bras pend.
function articule(a: Pt, b: Pt, l1: number, l2: number, sens: 1 | -1): Pt {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  const dd = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const x = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const ux = dx / d, uy = dy / d;
  return [a[0] + ux * x + sens * uy * h, a[1] + uy * x - sens * ux * h];
}

// Le tronc : t = inclinaison depuis la verticale, en degrés (0 = droit,
// + = penché vers l'avant/la droite, −90 = allongé tête à gauche).
// `pt(a, b)` : un point à a le long du tronc depuis la hanche, b vers l'avant
// (côté ventre). Sert à poser une barre sur le dos, devant les clavicules…
export const tronc = (h: Pt, t: number, k = 1) => {
  const r = t * RAD, u: Pt = [Math.sin(r), -Math.cos(r)], f: Pt = [Math.cos(r), Math.sin(r)];
  const pt = (a: number, b: number): Pt => [h[0] + u[0] * a + f[0] * b, h[1] + u[1] * a + f[1] * b];
  return { ep: pt(L.tronc * k, 0), pt };
};

type Spec = {
  k?: number;         // échelle (1 = le bonhomme debout de référence)
  h: Pt;              // hanche
  t?: number;         // inclinaison du tronc (°)
  tt?: number;        // inclinaison de la tête (défaut : celle du tronc)
  cD: Pt; cG?: Pt;    // chevilles
  pD?: Pt; pG?: Pt;   // pointes de pied (défaut : à plat vers l'avant)
  mD: Pt; mG?: Pt;    // mains
  gD?: Pt; gG?: Pt;   // genoux imposés
  coD?: Pt; coG?: Pt; // coudes imposés
  sg?: 1 | -1;        // côté de pliure des genoux (défaut +1)
  sc?: 1 | -1;        // côté de pliure des coudes (défaut −1)
  d?: Pt;             // décalage du côté éloigné (défaut [−3, 0])
};
export function corps(s: Spec): Pose {
  const k = s.k ?? 1, t = s.t ?? 0, tt = (s.tt ?? t) * RAD, sg = s.sg ?? 1, sc = s.sc ?? -1;
  const d = s.d ?? [-3, 0];
  const loin = (p: Pt): Pt => [p[0] + d[0], p[1] + d[1]];
  const aPlat = (c: Pt): Pt => [c[0] + 9 * k, c[1] + 2 * k];
  const { ep } = tronc(s.h, t, k);
  const tete: Pt = [ep[0] + L.tete * k * Math.sin(tt), ep[1] - L.tete * k * Math.cos(tt)];
  const cG = s.cG ?? loin(s.cD), mG = s.mG ?? loin(s.mD);
  const bras = (m: Pt) => articule(ep, m, L.bras * k, L.avantBras * k, sc);
  const genou = (c: Pt) => articule(s.h, c, L.cuisse * k, L.tibia * k, sg);
  const p: Pose = {
    tete, epaule: ep, hanche: s.h,
    coudeD: s.coD ?? bras(s.mD), mainD: s.mD,
    genouD: s.gD ?? genou(s.cD), chevilleD: s.cD, piedD: s.pD ?? aPlat(s.cD),
    coudeG: s.coG ?? (s.coD ? loin(s.coD) : bras(mG)), mainG: mG,
    genouG: s.gG ?? (s.gD ? loin(s.gD) : genou(cG)), chevilleG: cG, piedG: s.pG ?? (s.pD ? loin(s.pD) : aPlat(cG)),
  };
  return Object.fromEntries(Object.entries(p).map(([key, v]) => [key, rond(v)])) as Pose;
}

// La barre posée sur le haut du dos (trapèzes), juste derrière la nuque.
export const surLeDos = (h: Pt, t: number, k = 1): Pt => tronc(h, t, k).pt(L.tronc * k - 1, -5);

// ── 1. Squat barre, front squat ───────────────────────────────────────────
const pieds = { cD: [101, 108] as Pt, cG: [98, 108] as Pt };
const squatB = (h: Pt, t: number): Pose => corps({ h, t, ...pieds, mD: surLeDos(h, t), sc: 1 });
const squatBarreHaut = squatB([99, 70], 6);
const squatBarreBas = squatB([81, 91], 40);
// Front squat : barre devant les clavicules, coudes hauts vers l'avant, buste droit.
const frontS = (h: Pt, t: number): Pose => {
  const r = tronc(h, t);
  return corps({ h, t, ...pieds, mD: r.pt(L.tronc + 1, 7), coD: r.pt(L.tronc - 3, 20) });
};
const frontHaut = frontS([99, 70], 2);
const frontBas = frontS([87, 93], 24);

// ── 2. Soulevé de terre, roumain, good morning ────────────────────────────
// Barre au sol (centre à y 99) au-dessus du milieu du pied, bras tendus.
const sdtHaut = corps({ h: [99, 70], ...pieds, mD: [103, 72] });
const sdtBas = corps({ h: [80, 87], t: 50, ...pieds, mD: [106, 98] });
// Roumain : genoux à peine fléchis, les fesses partent en arrière, la barre
// glisse le long des cuisses jusque sous les genoux.
const rdlHaut = corps({ h: [96, 70], cD: [98, 108], cG: [95, 108], mD: [100, 72] });
const rdlBas = corps({ h: [81, 74], t: 66, cD: [98, 108], cG: [95, 108], mD: [108, 93] });
// Good morning : barre sur le dos, on se penche buste droit jusqu'à l'horizontale.
const gmHaut = corps({ h: [96, 70], cD: [98, 108], cG: [95, 108], mD: surLeDos([96, 70], 4), t: 4, sc: 1 });
const gmBas = corps({ h: [84, 73], t: 78, cD: [98, 108], cG: [95, 108], mD: surLeDos([84, 73], 78), sc: 1 });

// ── 3. Développé couché, développé incliné ────────────────────────────────
// Allongé sur le banc (tête à gauche), pieds à plat au sol, la barre descend
// jusqu'à la poitrine puis remonte bras tendus à l'aplomb des épaules.
const KC = 1.2;
const couche = (mD: Pt): Pose => corps({ k: KC, h: [100, 82], t: -90, cD: [128, 108], mD, sc: 1, d: [3, -1] });
const coucheHaut = couche([62, 42]);
const coucheBas = couche([66, 66]);
const BANC: [number, number, number, number][] = [[30, 88, 110, 88], [40, 88, 40, 109], [100, 88, 100, 109]];
// Incliné : dossier à ~30°, la barre monte à la verticale des épaules.
const HI: Pt = [100, 84], TI = -60;
const incline = (mD: Pt): Pose => corps({ k: KC, h: HI, t: TI, cD: [130, 108], mD, sc: 1, d: [3, -1] });
const inclineHaut = incline([66, 24]);
const inclineBas = incline([72, 50]);
const BANC_INCLINE: [number, number, number, number][] = (() => {
  const r = tronc(HI, TI, KC), a = r.pt(4, -7), b = r.pt(L.tronc * KC + 2, -7);
  return [[rond(a)[0], rond(a)[1], rond(b)[0], rond(b)[1]], [rond(a)[0], rond(a)[1], 116, 91], [104, 91, 104, 109]];
})();

// ── 4. Développé militaire (debout) ───────────────────────────────────────
// Un peu plus petit pour que la barre au-dessus de la tête tienne dans le cadre.
const KM = 0.85;
const piedsM = { cD: [101, 108] as Pt, cG: [98, 108] as Pt };
const HM: Pt = [100, 108 - (L.cuisse + L.tibia) * KM + 0.5];
const mil = tronc(HM, 0, KM);
const militaireBas = corps({ k: KM, h: HM, ...piedsM, mD: mil.pt(L.tronc * KM + 1, 6), coD: mil.pt(L.tronc * KM - 13, 8) });
const militaireHaut = corps({ k: KM, h: HM, tt: -8, ...piedsM, mD: [mil.ep[0] + 1, mil.ep[1] - (L.bras + L.avantBras) * KM + 1] });

// ── 5. Rowing barre, buste penché ─────────────────────────────────────────
const RH: Pt = [84, 74], RT = 65;
const rowingBas = corps({ h: RH, t: RT, cD: [100, 108], cG: [97, 108], mD: [112, 93] });
const rowingHaut = corps({ h: RH, t: RT, cD: [100, 108], cG: [97, 108], mD: rond(tronc(RH, RT).pt(11, 12)) });

// ── 6. Hip thrust barre : haut du dos sur le banc, barre sur les hanches ──
const KT = 1.2;
const EPT: Pt = [58, 80];
const thrust = (angle: number): Pose => {
  // La hanche tourne autour des épaules (posées sur le banc).
  const lt = L.tronc * KT, a = angle * RAD;
  const h: Pt = [EPT[0] + lt * Math.cos(a), EPT[1] + lt * Math.sin(a)];
  return corps({ k: KT, h, t: -90 + angle, tt: -90, cD: [124, 108], mD: [h[0] - 1, h[1] - 15], sc: 1, d: [3, -1] });
};
export const thrustBas = thrust(34);
export const thrustHaut = thrust(0);
export const BANC_THRUST: [number, number, number, number][] = [[18, 86, 55, 86], [24, 86, 24, 109], [50, 86, 50, 109]];

// ── 7. Tractions, rowing inversé ──────────────────────────────────────────
// Suspendu à la barre (y 18), genoux pliés, pieds croisés derrière.
const KP = 0.85, BARRE_Y = 18;
const traction = (epY: number, avance: number): Pose => {
  const lt = L.tronc * KP, h: Pt = [98 - avance * 0.3, epY + lt];
  const mD: Pt = [101, BARRE_Y + 1];
  return corps({
    k: KP, h, t: 4, tt: avance ? -6 : 0, mD, mG: [98, BARRE_Y + 1], sc: 1,
    gD: [h[0] + 8, h[1] + 15], cD: [h[0] - 6, h[1] + 25], pD: [h[0] - 9, h[1] + 32],
    gG: [h[0] + 6, h[1] + 15], cG: [h[0] - 8, h[1] + 24], pG: [h[0] - 11, h[1] + 31],
  });
};
const tractionBas = traction(BARRE_Y + (L.bras + L.avantBras) * KP - 1, 0);
const tractionHaut = traction(BARRE_Y + 13, 1);
const BARRE_TRACTION: [number, number, number, number][] = [[64, BARRE_Y, 136, BARRE_Y]];
// Rowing inversé : corps gainé des talons aux épaules, sous une barre basse.
const KI = 1.1, BI_Y = 56, TALON: Pt = [146, 106];
const inverse = (epY: number): Pose => {
  const lj = (L.cuisse + L.tibia) * KI, lt = L.tronc * KI, tot = lj + lt;
  const s = (TALON[1] - epY) / tot, c = Math.sqrt(1 - s * s);
  const ep: Pt = [TALON[0] - tot * c, epY];
  const h: Pt = [TALON[0] - lj * c, TALON[1] - lj * s];
  const t = Math.atan2(ep[0] - h[0], -(ep[1] - h[1])) / RAD;
  return corps({ k: KI, h, t, cD: TALON, pD: [TALON[0] + 3, TALON[1] - 9], mD: [58, BI_Y + 1], sc: -1, sg: -1, d: [3, -1] });
};
const inverseBas = inverse(BI_Y + (L.bras + L.avantBras) * KI - 1);
const inverseHaut = inverse(BI_Y + 11);
const BARRE_BASSE: [number, number, number, number][] = [[42, BI_Y, 76, BI_Y], [46, BI_Y, 46, 109]];

// ── 8. Poulies : tirage vertical, tirage horizontal, face pull ────────────
// Tirage vertical : assis, cuisses bloquées sous le boudin, on tire la barre
// de la poulie haute jusqu'au haut de la poitrine, coudes vers le bas.
const HV: Pt = [92, 84];
const vertical = (mD: Pt, t: number): Pose => corps({ h: HV, t, cD: [112, 108], cG: [109, 108], gD: [112, 88], gG: [109, 88], mD, mG: [mD[0] - 3, mD[1]] });
const verticalHaut = vertical([101, 17], 0);
const verticalBas = vertical([106, 51], -8);
const POULIE_HAUTE: Pt = [101, 7];
const MACHINE_VERTICAL: [number, number, number, number][] = [[80, 89, 102, 89], [90, 89, 90, 109], [106, 81, 120, 81], [101, 7, 146, 7], [146, 7, 146, 109]];
// Tirage horizontal : assis bas, pieds contre les cale-pieds, on tire la
// poignée de la poulie basse jusqu'au nombril, buste droit.
const HH: Pt = [80, 92];
const horizontal = (mD: Pt, t: number): Pose => corps({ h: HH, t, cD: [116, 97], pD: [120, 89], mD });
const horizontalTendu = horizontal([126, 72], 22);
const horizontalTire = horizontal([100, 76], -4);
const POULIE_BASSE: Pt = [160, 78];
const MACHINE_HORIZONTAL: [number, number, number, number][] = [[62, 97, 96, 97], [70, 97, 70, 109], [90, 97, 90, 109], [126, 84, 126, 104], [160, 78, 160, 109], [126, 104, 160, 104]];
// Face pull : debout, poulie à hauteur de tête ; on tire la corde vers le
// visage, coudes hauts et en arrière.
const facePullTendu = corps({ h: [96, 70], t: -4, cD: [100, 108], cG: [88, 108], mD: [132, 36] });
const facePullTire = corps({ h: [96, 70], t: -4, cD: [100, 108], cG: [88, 108], mD: [100, 24], coD: [79, 33] });
const POULIE_FACE: Pt = [182, 32];
const MACHINE_FACE: [number, number, number, number][] = [[184, 8, 184, 109]];

// ── 9. Presse à cuisses, leg extension, leg curl ──────────────────────────
// Presse : dossier incliné, les pieds poussent le plateau le long du rail (45°).
const KL = 1.1, HP: Pt = [80, 92], TP = -52;
const RAIL = [Math.cos(-40 * RAD), Math.sin(-40 * RAD)];
const presse = (dist: number): Pose => {
  const c: Pt = [HP[0] + RAIL[0] * dist, HP[1] + RAIL[1] * dist];
  // La plante du pied à plat sur le plateau (perpendiculaire au rail).
  const p: Pt = [c[0] + RAIL[1] * 9, c[1] - RAIL[0] * 9];
  return corps({ k: KL, h: HP, t: TP, cD: c, pD: p, mD: [HP[0] + 4, HP[1] + 4], d: [3, -2] });
};
export const presseBas = presse(24);
export const presseHaut = presse(42);
export const MACHINE_PRESSE: [number, number, number, number][] = (() => {
  const r = tronc(HP, TP, KL), a = r.pt(-4, -7), b = r.pt(L.tronc * KL - 2, -7);
  // Le rail du chariot, parallèle à la course des pieds, juste dessous.
  const sur = (d: number): Pt => rond([HP[0] + RAIL[0] * d - RAIL[1] * 11, HP[1] + RAIL[1] * d + RAIL[0] * 11]);
  const [r1, r2] = [sur(18), sur(72)];
  const rail: [number, number, number, number][] = [[...r1, ...r2]];
  return [[rond(a)[0], rond(a)[1], rond(b)[0], rond(b)[1]], [rond(a)[0], rond(a)[1], rond(a)[0], 109], ...rail];
})();
// Leg extension : assis, dos calé, le tibia passe de la verticale à l'horizontale.
const HE: Pt = [86, 82], GE: Pt = [106, 82];
const extension = (angle: number): Pose => {
  const c: Pt = [GE[0] + L.tibia * Math.cos(angle * RAD), GE[1] + L.tibia * Math.sin(angle * RAD)];
  const p: Pt = [c[0] + 9 * Math.cos((angle - 80) * RAD), c[1] + 9 * Math.sin((angle - 80) * RAD)];
  return corps({ h: HE, t: -8, gD: GE, gG: [103, 82], cD: c, cG: [c[0] - 3, c[1]], pD: p, pG: [p[0] - 3, p[1]], mD: [90, 88] });
};
export const extensionBas = extension(92);
export const extensionHaut = extension(-4);
const MACHINE_EXTENSION: [number, number, number, number][] = [[74, 88, 106, 88], [74, 88, 69, 50], [90, 88, 90, 109]];
// Leg curl allongé : sur le ventre, genoux au bout du banc, talons vers les fesses.
const KLC = 1.2, HC: Pt = [98, 83], GC: Pt = [122, 84];
const curl = (angle: number): Pose => {
  const lt = L.tibia * KLC;
  const c: Pt = [GC[0] + lt * Math.cos(angle * RAD), GC[1] + lt * Math.sin(angle * RAD)];
  const p: Pt = [c[0] + 9 * Math.cos((angle + 80) * RAD), c[1] + 9 * Math.sin((angle + 80) * RAD)];
  return corps({ k: KLC, h: HC, t: -90, tt: -76, gD: GC, cD: c, pD: p, mD: [48, 96], sc: -1, d: [3, -1] });
};
const curlBas = curl(4);
const curlHaut = curl(-112);
const BANC_CURL: [number, number, number, number][] = [[34, 90, 124, 90], [44, 90, 44, 109], [112, 90, 112, 109]];

// ── 10. Dips aux barres parallèles ────────────────────────────────────────
const KD = 0.9, BD_Y = 60;
// En bas, les épaules passent devant les mains, les coudes reculent au-dessus
// des mains (avant-bras presque verticaux).
const MAIN_DIPS: Pt = [98, BD_Y - 1];
const dips = (ep: Pt, t: number, coD?: Pt): Pose => {
  const lt = L.tronc * KD, r = t * RAD;
  const h: Pt = [ep[0] - lt * Math.sin(r), ep[1] + lt * Math.cos(r)];
  return corps({
    k: KD, h, t, mD: MAIN_DIPS, coD, sc: -1,
    gD: [h[0] + 7, h[1] + 16], cD: [h[0] - 8, h[1] + 25], pD: [h[0] - 12, h[1] + 31],
    gG: [h[0] + 5, h[1] + 16], cG: [h[0] - 10, h[1] + 24], pG: [h[0] - 14, h[1] + 30],
  });
};
const dipsHaut = dips([99, BD_Y - (L.bras + L.avantBras) * KD + 1], 4);
const dipsBas = dips([109, BD_Y - 13], 22, [94, BD_Y - 15]);
const BARRES_PARALLELES: [number, number, number, number][] = [[76, BD_Y + 3, 136, BD_Y + 3], [132, BD_Y + 3, 132, 109]];

// ── 11. Mollets à la machine : charge sur les épaules, avant du pied sur une cale
const CALE: [number, number, number, number][] = [[98, 106, 126, 106]];
const molletMBas = corps({ h: [98, 64], cD: [99, 104], cG: [96, 104], pD: [109, 102], pG: [106, 102], mD: surLeDos([98, 64], 2), t: 2, sc: 1 });
const molletMHaut = corps({ h: [101, 54], cD: [102, 94], cG: [99, 94], pD: [108, 102], pG: [105, 102], mD: surLeDos([101, 54], 2), t: 2, sc: 1 });

// ── 12. Roue abdominale : à genoux, la roue part loin devant et revient ───
const KR = 1.2, GR: Pt = [66, 106];
const rollout = (h: Pt, t: number, mD: Pt, tt?: number): Pose =>
  corps({ k: KR, h, t, tt, gD: GR, gG: [GR[0] + 3, GR[1] - 1], cD: [GR[0] - 22, 106], pD: [GR[0] - 30, 108], mD, d: [3, -1] });
const rolloutRentre = rollout([74, 82], 50, [110, 99], 60);
const rolloutLoin = rollout([87, 91], 80, [164, 99], 84);

// ── 13. Extension lombaire (banc à 45°) ───────────────────────────────────
// Pieds calés, bassin sur le boudin ; le buste descend vers le sol puis
// remonte dans le prolongement des jambes. Bras croisés sur la poitrine.
const HX: Pt = [118, 50], JX = [Math.SQRT1_2, Math.SQRT1_2];   // jambes tendues à 45°
const LJ = L.cuisse + L.tibia;
const CH: Pt = [HX[0] + JX[0] * LJ, HX[1] + JX[1] * LJ];
const lombaire = (t: number): Pose => {
  const r = tronc(HX, t);
  // Sur le ventre, l'avant du corps est du côté b < 0.
  return corps({ h: HX, t, cD: CH, pD: [CH[0] + 7, CH[1] - 6], mD: rond(r.pt(L.tronc - 7, -5)), d: [3, -1] });
};
const lombaireBas = lombaire(-150);
const lombaireHaut = lombaire(-45);
// Le boudin sous les cuisses, le cale-pieds, et le cadre jusqu'au sol.
const BANC_LOMBAIRE: [number, number, number, number][] = (() => {
  const le = (a: number, b: number): Pt => rond([HX[0] + JX[0] * a - JX[1] * b, HX[1] + JX[1] * a + JX[0] * b]);
  const [p1, p2, f1, f2] = [le(4, 7), le(16, 7), le(LJ + 2, 7), le(LJ + 2, -6)];
  return [[...p1, ...p2], [...f1, ...f2], [...p2, ...f1], [p2[0], p2[1], p2[0] - 4, 109], [f1[0], f1[1], f1[0] + 4, 109]] as [number, number, number, number][];
})();

// ── Reconnaissance des intitulés ──────────────────────────────────────────
// Ces mouvements passent avant toutes les autres familles : on n'y prend
// jamais les haltères, la kettlebell, l'élastique, ni les étirements, ni les
// exercices maison chargés d'un haltère (« avec le 25kg », « au sol », « une
// jambe », « un bras », « bûcheron » : famille haltères).
const n = sansAccent;
export const horsJeu = (l: string) => /halt|dumbbell|kettle|\bkb\b|\bktl\b|\d+ ?kg|au sol|floor|une jambe|unilat|single.?leg|un bras|one.?arm|bucheron|elasti|\bbande\b|etir/.test(n(l));
export const si = (re: RegExp, sauf?: RegExp) => (l: string) => !horsJeu(l) && re.test(n(l)) && !(sauf && sauf.test(n(l)));

const estRollout = si(/roll.?out|ab.?wheel|\broue\b/);
const estLombaire = si(/hyper.?ext|extensions? (du dos|lombaire|dorsale)|back extension|lombaires? (au|sur (le|un)) banc|banc (a |des )?lombaire/);
const estLegExt = (l: string) => si(/\b(legs?|legues?|legge?s?)\s*-?\s*ext/)(l)
  || si(/extensions? (de |des |d')?(la |les )?(jambes?|genoux?|quadri\w*|cuisses?)/, /gainage|4 pattes|quadrupedie|planche|allonge/)(l) && /machine|assis|charge|lest|salle/.test(n(l));
const estLegCurl = si(/\b(legs?|legues?)\s*-?\s*curl|curl (des |aux )?ischio|ischio\w* (a la |sur )?machine|flexions? (de |des )?(jambes?|genoux) (a la |sur )?machine/);
const estMolletMachine = si(/mollet|calf/, /etir/);
const avecMachine = (l: string) => /machine|presse|smith|barre|guidee|debout (a|sur) la/.test(n(l));
const estPresse = si(/leg ?press|presse (a |aux )?(cuisses?|jambes?)|\bpresse\b/, /abdo|mollet|calf|developpe|epaule/);
const estSquatBarre = si(/squat/, /goblet|saut|jump|pistol|bulgar|tempo/);
const estFront = si(/front squat|squat (avant|devant|clavicul)|squat \w* ?(barre )?devant/);
const estRoumain = si(/roumain|romanian|\brdl\b|(souleve de terre|deadlift) (a |aux )?jambes? tendues?|stiff/);
const estSdt = si(/souleve de terre|deadlift|\bsdt\b/);
const estGoodMorning = si(/good.?morning/);
const estIncline = si(/(developpe|bench|press)\w* incline|incline (bench|press)/);
const estCouche = si(/developpe couche|bench.?press|\bbench\b|\bdc\b|developpe decline/);
const estMilitaire = si(/developpe (militaire|debout|nuque|epaules? (a la |barre|debout))|overhead press|military press|\bohp\b|push.?press/);
const estRowingBarre = (l: string) => si(/rowing|bent.?over row|barbell row|pendlay|yates/, /invers|assis|poulie|cable/)(l) && /barre|barbell|smith|pendlay|yates/.test(n(l));
const estHipThrust = (l: string) => si(/hip.?thrust/)(l) && /barre|barbell|machine|smith|lest|charg/.test(n(l));
const estInverse = si(/australien|rowing invers|traction\w* (horizontal|australien|invers)|inverted row|tirage invers|body.?row/);
const estTraction = si(/tractions?\b|pull.?ups?|chin.?ups?/, /traineau|luge|hanche|invers|horizontal|elastique/);
const estSupination = (l: string) => estTraction(l) && /supination|chin.?up|prise (inversee|serree)/.test(n(l));
const estVertical = si(/lat.?pull|pull.?down|tirage (vertical|poulie haute|haut\b|nuque|poitrine|devant)|poulie haute/);
const estHorizontal = si(/tirage (horizontal|assis|poulie basse|a la poulie|cable)|seated (cable )?row|cable row|poulie basse|rowing (assis|a la poulie|poulie|cable|machine)|low row/);
const estFacePull = si(/face.?pull|tirage (visage|au visage|a la face)/);
const estDipsBarres = (l: string) => si(/\bdips?\b/, /chaise|\bbanc\b|sol\b/)(l) && /barres?|parallele|machine|leste|charg/.test(n(l));

const monte: [number, number, number][] = [[0, 0, 400], [1, 1100, 250], [0, 900, 0]];
export const SALLE: Mouvement[] = [
  // Les plus précis d'abord (« AB ROLLOUT (avec roue ou barre) » avant la barre).
  {
    id: "roue-abdominale", nom: "Roue abdominale", reconnait: estRollout,
    poses: [rolloutRentre, rolloutLoin], charge: "barre",
    sequence: [[0, 0, 400], [1, 1500, 300], [0, 1100, 0]],
  },
  {
    id: "extension-lombaire", nom: "Extension lombaire au banc", reconnait: estLombaire,
    poses: [lombaireBas, lombaireHaut], decor: BANC_LOMBAIRE,
    sequence: [[0, 0, 300], [1, 1000, 500], [0, 1100, 0]],
  },
  {
    id: "leg-extension", nom: "Leg extension", reconnait: estLegExt,
    poses: [extensionBas, extensionHaut], decor: MACHINE_EXTENSION, travail: "jambeD",
    // Montée dynamique, descente freinée.
    sequence: [[0, 0, 300], [1, 700, 400], [0, 1400, 0]],
  },
  {
    id: "leg-curl", nom: "Leg curl allongé", reconnait: estLegCurl,
    poses: [curlBas, curlHaut], decor: BANC_CURL, travail: "jambeD",
    sequence: [[0, 0, 300], [1, 800, 300], [0, 1300, 0]],
  },
  {
    id: "mollets-machine", nom: "Mollets à la machine",
    reconnait: (l) => estMolletMachine(l) && avecMachine(l),
    poses: [molletMBas, molletMHaut], charge: "barre", decor: CALE,
    sequence: [[0, 0, 300], [1, 700, 500], [0, 1000, 0]],
  },
  {
    id: "presse-cuisses", nom: "Presse à cuisses", reconnait: estPresse,
    poses: [presseHaut, presseBas], decor: MACHINE_PRESSE,
    sequence: [[0, 0, 300], [1, 1100, 200], [0, 900, 0]],
  },
  {
    id: "front-squat", nom: "Front squat", reconnait: (l) => estFront(l) && estSquatBarre(l),
    poses: [frontHaut, frontBas], charge: "barre", sequence: monte,
  },
  {
    id: "squat-barre", nom: "Squat barre",
    reconnait: (l) => estSquatBarre(l) && /barre|smith|guidee|back squat|hack|machine|rack/.test(n(l)),
    poses: [squatBarreHaut, squatBarreBas], charge: "barre", sequence: monte,
  },
  {
    id: "souleve-de-terre-roumain", nom: "Soulevé de terre roumain", reconnait: estRoumain,
    poses: [rdlHaut, rdlBas], charge: "barre",
    sequence: [[0, 0, 300], [1, 1300, 200], [0, 1000, 0]],
  },
  {
    id: "souleve-de-terre", nom: "Soulevé de terre", reconnait: estSdt,
    poses: [sdtBas, sdtHaut], charge: "barre",
    sequence: [[0, 0, 400], [1, 1000, 400], [0, 1100, 0]],
  },
  {
    id: "good-morning", nom: "Good morning", reconnait: estGoodMorning,
    poses: [gmHaut, gmBas], charge: "barre",
    sequence: [[0, 0, 300], [1, 1300, 200], [0, 1000, 0]],
  },
  {
    id: "developpe-incline", nom: "Développé incliné", reconnait: estIncline,
    poses: [inclineHaut, inclineBas], charge: "barre", decor: BANC_INCLINE,
    sequence: [[0, 0, 300], [1, 1100, 200], [0, 800, 0]],
  },
  {
    id: "developpe-couche", nom: "Développé couché", reconnait: estCouche,
    poses: [coucheHaut, coucheBas], charge: "barre", decor: BANC,
    sequence: [[0, 0, 300], [1, 1100, 200], [0, 800, 0]],
  },
  {
    id: "developpe-militaire", nom: "Développé militaire", reconnait: estMilitaire,
    poses: [militaireBas, militaireHaut], charge: "barre",
    sequence: [[0, 0, 300], [1, 900, 300], [0, 1100, 0]],
  },
  {
    id: "rowing-barre", nom: "Rowing barre", reconnait: estRowingBarre,
    poses: [rowingBas, rowingHaut], charge: "barre", travail: "brasD",
    sequence: [[0, 0, 300], [1, 700, 300], [0, 1000, 0]],
  },
  {
    id: "hip-thrust", nom: "Hip thrust barre", reconnait: estHipThrust,
    poses: [thrustBas, thrustHaut], charge: "barre", decor: BANC_THRUST,
    sequence: [[0, 0, 300], [1, 800, 600], [0, 1000, 0]],
  },
  {
    id: "rowing-inverse", nom: "Rowing inversé", reconnait: estInverse,
    poses: [inverseBas, inverseHaut], decor: BARRE_BASSE, travail: "brasD",
    sequence: [[0, 0, 300], [1, 800, 300], [0, 1000, 0]],
  },
  {
    id: "tractions-supination", nom: "Tractions supination", reconnait: estSupination,
    poses: [tractionBas, tractionHaut], decor: BARRE_TRACTION, travail: "brasD",
    sequence: [[0, 0, 400], [1, 1000, 300], [0, 1200, 0]],
  },
  {
    id: "tractions", nom: "Tractions", reconnait: estTraction,
    poses: [tractionBas, tractionHaut], decor: BARRE_TRACTION, travail: "brasD",
    sequence: [[0, 0, 400], [1, 1000, 300], [0, 1200, 0]],
  },
  {
    id: "face-pull", nom: "Face pull", reconnait: estFacePull,
    poses: [facePullTendu, facePullTire], charge: "elastique", ancre: POULIE_FACE, decor: MACHINE_FACE, travail: "brasD",
    sequence: [[0, 0, 300], [1, 800, 400], [0, 1000, 0]],
  },
  {
    id: "tirage-vertical", nom: "Tirage vertical (poulie haute)", reconnait: estVertical,
    poses: [verticalHaut, verticalBas], charge: "elastique", ancre: POULIE_HAUTE, decor: MACHINE_VERTICAL, travail: "brasD",
    sequence: [[0, 0, 300], [1, 900, 300], [0, 1100, 0]],
  },
  {
    id: "tirage-horizontal", nom: "Tirage horizontal (poulie basse)", reconnait: estHorizontal,
    poses: [horizontalTendu, horizontalTire], charge: "elastique", ancre: POULIE_BASSE, decor: MACHINE_HORIZONTAL, travail: "brasD",
    sequence: [[0, 0, 300], [1, 900, 400], [0, 1100, 0]],
  },
  {
    id: "dips-barres", nom: "Dips aux barres parallèles", reconnait: estDipsBarres,
    poses: [dipsHaut, dipsBas], decor: BARRES_PARALLELES, travail: "brasD",
    sequence: [[0, 0, 300], [1, 1000, 200], [0, 900, 0]],
  },
];
