// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements/renfo.ts — garder les deux identiques.
import { type Mouvement, type Pose, type Pt, type Membre, sansAccent, cote, miroirMembres } from "./base";

// ─────────────────────────────────────────────────────────────────────────
// Famille « renfo » : renforcement au poids du corps et à l'élastique
// (quatre pattes, ours, chenille, fessiers, Copenhague, nordiques, pliométrie
// légère, mobilité, quelques étirements qui manquaient).
// Trois gabarits, repris des autres familles :
//   – debout (jambes.ts) : ≈ 90 de haut, segments courts (tronc 34) ;
//   – au sol (gainage.ts) : tête à gauche, segments longs (tronc 58) ;
//   – vue « de dessus » (Y-T-W, gainage écart) : `face: true`, corps couché
//     à l'horizontale, les membres gauche/droit de part et d'autre.
// Côté PROCHE = droit (…D) ; vue de face : côté droit de la personne à GAUCHE.
// ─────────────────────────────────────────────────────────────────────────

const RAD = Math.PI / 180;
const arr = (n: number) => Math.round(n * 10) / 10;
const rond = (p: Pose): Pose => Object.fromEntries(Object.entries(p).map(([k, [x, y]]) => [k, [arr(x), arr(y)]])) as Pose;

// Le point à distance l de p dans la direction deg (0 = droite, 90 = bas, −90 = haut, 180 = gauche).
const va = (p: Pt, deg: number, l: number): Pt => [arr(p[0] + l * Math.cos(deg * RAD)), arr(p[1] + l * Math.sin(deg * RAD))];
// L'articulation du milieu (coude, genou) entre a et b, segments l1 et l2 ;
// sens = 1 ou −1 choisit de quel côté de la droite a→b se fait la pliure
// (sens 1 : à gauche en allant de a vers b, dans le repère écran).
const milieu = (a: Pt, b: Pt, l1: number, l2: number, sens: 1 | -1): Pt => {
  const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
  const d = Math.min(Math.max(n, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const ux = dx / n, uy = dy / n;
  const le = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - le * le, 0));
  return [arr(a[0] + ux * le - sens * uy * h), arr(a[1] + uy * le + sens * ux * h)];
};
const sur = (a: Pt, b: Pt, t: number): Pt => [arr(a[0] + (b[0] - a[0]) * t), arr(a[1] + (b[1] - a[1]) * t)];
// Décalage du côté éloigné (pâle), pour qu'il se devine derrière le côté proche.
const loin = (p: Pt, d: Pt = [4, -1]): Pt => [arr(p[0] + d[0]), arr(p[1] + d[1])];
// Vue de face : on retourne le dessin (x → 200 − x) et on échange gauche/droite.
const miroirX = (p: Pose): Pose =>
  miroirMembres(Object.fromEntries(Object.entries(p).map(([k, [x, y]]) => [k, [arr(200 - x), y]])) as Pose);
const miroirTrait = ([a, b, c, d]: [number, number, number, number]): [number, number, number, number] => [200 - a, b, 200 - c, d];

// ── Gabarit debout (celui de jambes.ts) ───────────────────────────────────
const L = { tronc: 34, tete: 14, cuisse: 20, tibia: 19.5, bras: 18, avantBras: 16 };
function articule(a: Pt, b: Pt, l1: number, l2: number, sens: 1 | -1): Pt {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  const dd = Math.min(d, l1 + l2 - 0.01);
  const x = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const ux = dx / d, uy = dy / d;
  return [a[0] + ux * x + sens * uy * h, a[1] + uy * x - sens * ux * h];
}
type Spec = { h: Pt; t?: number; cD: Pt; cG: Pt; pD?: Pt; pG?: Pt; mD: Pt; mG: Pt; gD?: Pt; gG?: Pt; tete?: Pt };
const aPlat = (c: Pt): Pt => [c[0] + 9, c[1] + 2];
const surPointe = (c: Pt): Pt => [c[0] + 4, c[1] + 9];
function corps(s: Spec): Pose {
  const t = (s.t ?? 0) * RAD;
  const epaule: Pt = [s.h[0] + L.tronc * Math.sin(t), s.h[1] - L.tronc * Math.cos(t)];
  const tete: Pt = s.tete ?? [epaule[0] + L.tete * Math.sin(t * 0.8), epaule[1] - L.tete * Math.cos(t * 0.8)];
  return rond({
    tete, epaule, hanche: s.h,
    coudeD: articule(epaule, s.mD, L.bras, L.avantBras, -1), mainD: s.mD,
    genouD: s.gD ?? articule(s.h, s.cD, L.cuisse, L.tibia, 1), chevilleD: s.cD, piedD: s.pD ?? aPlat(s.cD),
    coudeG: articule(epaule, s.mG, L.bras, L.avantBras, -1), mainG: s.mG,
    genouG: s.gG ?? articule(s.h, s.cG, L.cuisse, L.tibia, 1), chevilleG: s.cG, piedG: s.pG ?? aPlat(s.cG),
  });
}
const debout = (x = 100): Pose => corps({ h: [x, 70], cD: [x + 1, 108], cG: [x - 2, 108], mD: [x + 2, 69], mG: [x - 1, 69] });

// Debout de face (jambes.ts) : côté droit de la personne à gauche de l'écran.
const faceDebout: Pose = {
  tete: [100, 20], epaule: [100, 34], hanche: [100, 70],
  coudeD: [84, 52], mainD: [92, 68], genouD: [97, 89], chevilleD: [96, 108], piedD: [90, 110],
  coudeG: [116, 52], mainG: [108, 68], genouG: [103, 89], chevilleG: [104, 108], piedG: [110, 110],
};

// ── Gabarit au sol (celui de gainage.ts) ──────────────────────────────────
const TETE = 14, TRONC = 58, CUISSE = 36, TIBIA = 36, PIED = 10, BRAS = 26, AVB = 25;

// ── Quatre pattes (profil, tête à gauche) ─────────────────────────────────
// Genoux sous les hanches, mains sous les épaules, dos plat.
const Q_GENOU: Pt = [118, 106], Q_MAIN: Pt = [61, 107];
type Quat = { e?: Pt; h?: Pt; tete?: number; gD?: Pt; gG?: Pt };
const quatre = (o: Quat = {}): Pose => {
  const h = o.h ?? [118, 70], e = o.e ?? [61, 57];
  const gD = o.gD ?? Q_GENOU, gG = o.gG ?? loin(Q_GENOU, [4, 0]);
  const pied = (g: Pt) => { const c: Pt = [g[0] + 35, g[1] - 1]; return { c, p: [c[0] + 9, c[1] + 2] as Pt }; };
  const jD = pied(gD), jG = pied(gG);
  const mG = loin(Q_MAIN, [4, 0]);
  return rond({
    tete: va(e, o.tete ?? 192, TETE), epaule: e, hanche: h,
    coudeD: milieu(e, Q_MAIN, BRAS, AVB, -1), mainD: Q_MAIN,
    coudeG: milieu(loin(e, [4, -1]), mG, BRAS, AVB, -1), mainG: mG,
    genouD: gD, chevilleD: jD.c, piedD: jD.p, genouG: gG, chevilleG: jG.c, piedG: jG.p,
  });
};
const q0 = quatre();

// Chien d'arrêt : bras droit (proche) devant, jambe gauche (éloignée) derrière,
// tous deux à l'horizontale ; puis l'inverse.
const chien = (brasD: boolean): Pose => {
  const b = q0, e = b.epaule, h = b.hanche;
  const bc = va(e, 194, BRAS), bm = va(bc, 194, AVB);
  const jg = va(h, -9, CUISSE), jc = va(jg, -9, TIBIA), jp = va(jc, 80, 8);
  return brasD
    ? { ...b, coudeD: bc, mainD: bm, genouG: loin(jg, [2, -1]), chevilleG: loin(jc, [2, -1]), piedG: loin(jp, [2, -1]) }
    : { ...b, coudeG: loin(bc, [2, -1]), mainG: loin(bm, [2, -1]), genouD: jg, chevilleD: jc, piedD: jp };
};

// Chat-vache : dos rond (épaules hautes, tête rentrée) / dos creux (tête levée).
const chat = quatre({ e: [61, 49], h: [118, 67], tete: 112 });
const vache = quatre({ e: [61, 61], h: [118, 75], tete: 226 });

// Ours : sur les mains et la pointe des pieds, genoux décollés juste au-dessus du sol.
const ours = (o: { dMain?: number; gMain?: number; dGenou?: number; gGenou?: number; leveD?: number; leveG?: number } = {}): Pose => {
  const e: Pt = [61, 58], h: Pt = [117, 62];
  const mD: Pt = [61 + (o.dMain ?? 0), 107 - (o.leveD ?? 0)], mG: Pt = [65 + (o.gMain ?? 0), 107 - (o.leveG ?? 0)];
  const jambe = (dx: number, leve: number, dl: Pt) => {
    const c: Pt = [152 + dx + dl[0], 101 - leve + dl[1]];
    return { g: milieu([h[0] + dl[0], h[1] + dl[1]], c, CUISSE, TIBIA, 1), c, p: [c[0] + 5, c[1] + 8] as Pt };
  };
  // Le pied qui avance est celui opposé à la main qui avance.
  const jD = jambe(o.dGenou ?? 0, o.leveG ?? 0, [0, 0]), jG = jambe(o.gGenou ?? 0, o.leveD ?? 0, [4, -1]);
  return rond({
    tete: va(e, 196, TETE), epaule: e, hanche: h,
    coudeD: milieu(e, mD, BRAS, AVB, -1), mainD: mD, coudeG: milieu(loin(e, [4, -1]), mG, BRAS, AVB, -1), mainG: mG,
    genouD: jD.g, chevilleD: jD.c, piedD: jD.p, genouG: jG.g, chevilleG: jG.c, piedG: jG.p,
  });
};
const oursA = ours({ dMain: -12, gGenou: -12 });
const oursAB = ours({ dMain: -6, gGenou: -6, leveG: 7 });
const oursB = ours({ gMain: -12, dGenou: -12 });
const oursBA = ours({ gMain: -6, dGenou: -6, leveD: 7 });
// Planche de l'ours : du quatre pattes orteils rentrés, les genoux décollent.
const oursPose = ours();
const oursGenouxSol = rond({
  ...oursPose, hanche: [117, 70],
  genouD: [118, 106], chevilleD: [152, 104], piedD: [157, 110],
  genouG: [122, 105], chevilleG: [156, 103], piedG: [161, 109],
});

// Donkey kick : genou plié à 90°, la cuisse monte à l'horizontale, plante du pied vers le ciel.
const donkey = (() => {
  const h = q0.hanche, g = va(h, -8, CUISSE), c = va(g, -98, TIBIA), p = va(c, -8, 9);
  return { ...q0, genouD: g, chevilleD: c, piedD: p };
})();

// ── Chenille (debout → mains au sol → planche → retour), tournée vers la droite ─
// Gabarit debout ; la tête suit le tronc quand on se penche.
const libre = (o: { h: Pt; e: Pt; tete: Pt; mD: Pt; mG: Pt; cD: Pt; cG: Pt; pD: Pt; pG: Pt; sensCoude?: 1 | -1; sensGenou?: 1 | -1 }): Pose => rond({
  tete: o.tete, epaule: o.e, hanche: o.h,
  coudeD: articule(o.e, o.mD, L.bras, L.avantBras, o.sensCoude ?? -1), mainD: o.mD,
  coudeG: articule(o.e, o.mG, L.bras, L.avantBras, o.sensCoude ?? -1), mainG: o.mG,
  genouD: articule(o.h, o.cD, L.cuisse, L.tibia, o.sensGenou ?? 1), chevilleD: o.cD, piedD: o.pD,
  genouG: articule(o.h, o.cG, L.cuisse, L.tibia, o.sensGenou ?? 1), chevilleG: o.cG, piedG: o.pG,
});
const tetePenchee = (h: Pt, e: Pt, k = 1): Pt => { const d = Math.hypot(e[0] - h[0], e[1] - h[1]); return [e[0] + ((e[0] - h[0]) / d) * L.tete * k, e[1] + ((e[1] - h[1]) / d) * L.tete * k]; };
const CH_X = 58;
const chDebout = debout(CH_X);
const chPlie = (() => {
  const h: Pt = [CH_X - 4, 73], e = va(h, 42, L.tronc);
  return libre({ h, e, tete: tetePenchee(h, e, 0.85), mD: [CH_X + 38, 108], mG: [CH_X + 35, 108], cD: [CH_X + 1, 108], cG: [CH_X - 2, 108], pD: aPlat([CH_X + 1, 108]), pG: aPlat([CH_X - 2, 108]) });
})();
const chMilieu = (() => {
  const h: Pt = [CH_X + 6, 71], m: Pt = [CH_X + 55, 108], e = milieu(h, m, L.tronc, 33, -1);
  return libre({ h, e, tete: tetePenchee(h, e, 0.9), mD: m, mG: [m[0] - 3, 108], cD: [CH_X + 1, 108], cG: [CH_X - 2, 108], pD: aPlat([CH_X + 1, 108]), pG: aPlat([CH_X - 2, 108]) });
})();
const chPlanche = (() => {
  const m: Pt = [CH_X + 72, 108], e: Pt = [m[0], 75], c: Pt = [CH_X + 2, 103];
  const h = sur(e, c, L.tronc / (L.tronc + L.cuisse + L.tibia));
  return libre({ h, e, tete: tetePenchee(h, e), mD: m, mG: [m[0] - 3, 108], cD: c, cG: [c[0] - 3, c[1]], pD: surPointe(c), pG: surPointe([c[0] - 3, c[1]]) });
})();

// ── Balancés de jambes (debout, main éloignée en appui sur un poteau) ─────
const POTEAU: [number, number, number, number] = [116, 36, 116, 110];
const balance = (ang: number): Pose => {
  const h: Pt = [100, 70], c = va(h, 90 - ang, L.cuisse + L.tibia);
  const b = corps({ h, cD: c, cG: [98, 108], mD: [97, 68], mG: [116, 52], pD: va(c, 90 - ang - 80, 9) });
  return { ...b, genouD: sur(h, c, 0.5) };
};
// Latéraux (de face) : la jambe droite passe devant l'autre puis s'ouvre.
const balLat = (ang: number): Pose => {
  const h: Pt = [100, 70], c = va(h, 90 + ang, 39);
  return rond({ ...faceDebout, coudeD: [82, 52], mainD: [91, 67], coudeG: [118, 52], mainG: [109, 67], genouD: sur(h, c, 0.5), chevilleD: c, piedD: va(c, 90 + ang + 60, 6), genouG: [102, 89], chevilleG: [102, 108], piedG: [108, 110] });
};

// ── Couché sur le côté (vu de face, tête à gauche) ────────────────────────
// Appui sur le flanc droit (dessous = D), la tête posée sur le bras du dessous,
// la main du dessus au sol devant la poitrine. Côté G = jambe du dessus.
const COTE_E: Pt = [44, 97], COTE_H: Pt = [102, 99];
const surLeCote = (jambeHaut: number): Pose => {
  const jd = { g: va(COTE_H, 3, CUISSE), c: va(COTE_H, 3, CUISSE + TIBIA) };
  const jg = { g: va(COTE_H, -jambeHaut - 1, CUISSE), c: va(COTE_H, -jambeHaut - 1, CUISSE + TIBIA) };
  return rond({
    tete: [30, 90], epaule: COTE_E, hanche: COTE_H,
    coudeD: [22, 104], mainD: [26, 94], coudeG: [66, 95], mainG: [74, 108],
    genouD: jd.g, chevilleD: jd.c, piedD: va(jd.c, -80, 7),
    genouG: jg.g, chevilleG: jg.c, piedG: va(jg.c, -jambeHaut - 80, 7),
  });
};
// Coquillage : genoux pliés devant, pieds joints ; le genou du dessus s'ouvre.
const coquillage = (ouvert: boolean): Pose => {
  const b = surLeCote(0);
  // Vu de face, cuisses et tibias sont raccourcis : les pieds restent joints
  // au bout, le genou du dessus monte vers le ciel.
  const cD: Pt = [150, 104], cG: Pt = [150, 99];
  const gD: Pt = [126, 104], gG: Pt = ouvert ? [120, 72] : [126, 99];
  return rond({ ...b, genouD: gD, chevilleD: cD, piedD: [156, 101], genouG: gG, chevilleG: cG, piedG: [156, 96] });
};

// ── Quatre pattes vu de derrière (fire hydrant) ───────────────────────────
// Le bassin au premier plan, les épaules plus loin (plus haut), les tibias
// vers nous (raccourcis). Le genou gauche (droite de l'écran) s'ouvre sur le côté.
const derriere = (ouvre: boolean): Pose => {
  const h: Pt = [100, 62];
  const gG: Pt = ouvre ? [134, 64] : [113, 104], cG: Pt = ouvre ? [137, 88] : [114, 108];
  return rond({
    tete: [100, 46], epaule: [100, 56], hanche: h,
    coudeD: [84, 78], mainD: [74, 104], coudeG: [116, 78], mainG: [126, 104],
    genouD: [87, 104], chevilleD: [86, 108], piedD: [85, 111],
    genouG: gG, chevilleG: cG, piedG: [cG[0] + 1, cG[1] + 3],
  });
};

// ── Adducteurs Copenhague (vu de face, appui avant-bras droit) ────────────
// Le pied du dessus (G) sur un banc ; la jambe du dessous monte sous le banc.
const BANC: [number, number, number, number][] = [[148, 86, 194, 86], [152, 86, 152, 110], [190, 86, 190, 110]];
const copenhague = (dessousHaut: boolean, bassin = 0): Pose => {
  const e: Pt = [40, 82], c: Pt = [170, 82];
  const h: Pt = [arr(e[0] + (c[0] - e[0]) * TRONC / 130), arr(82 + bassin)];
  const gG = sur(h, c, 0.5);
  const cD: Pt = dessousHaut ? [166, 92] : [160, 106];
  return rond({
    tete: va(e, 186, TETE), epaule: e, hanche: h,
    coudeD: [40, 106], mainD: [62, 107], coudeG: [52, 64], mainG: [58, 42],
    genouD: sur(h, cD, 0.5), chevilleD: cD, piedD: va(cD, dessousHaut ? -60 : -70, 7),
    genouG: gG, chevilleG: c, piedG: va(c, -70, 7),
  });
};

// ── Ischios nordiques (à genoux, pieds bloqués, le buste descend d'une pièce) ─
// Gabarit intermédiaire pour tenir à genoux dans la boîte.
const N = { cuisse: 28, tronc: 44, tete: 12, bras: 20, avb: 19 };
const N_GENOU: Pt = [70, 106];
const nordique = (ang: number, mains: Pt | null): Pose => {
  const h = va(N_GENOU, ang, N.cuisse), e = va(h, ang, N.tronc), t = va(e, ang + 4, N.tete);
  // Bras croisés sur la poitrine, ou mains qui viennent amortir.
  const m = mains ?? va(e, ang + 115, 10);
  const c = mains ? milieu(e, m, N.bras, N.avb, 1) : va(e, ang + 160, N.bras);
  return rond({
    tete: t, epaule: e, hanche: h,
    coudeD: c, mainD: m, coudeG: loin(c, [3, -1]), mainG: loin(m, [3, -1]),
    genouD: N_GENOU, chevilleD: [40, 106], piedD: [34, 111],
    genouG: loin(N_GENOU, [3, 0]), chevilleG: [43, 105], piedG: [37, 110],
  });
};

// ── Pompes pike (bassin haut, la tête descend entre les mains) ────────────
const PK_MAIN: Pt = [56, 108], PK_CHEV: Pt = [134, 103];
const pike = (e: Pt, coude?: Pt): Pose => {
  const h = milieu(e, PK_CHEV, TRONC, CUISSE + TIBIA, -1);
  const d = Math.hypot(e[0] - h[0], e[1] - h[1]);
  const tete: Pt = [arr(e[0] + ((e[0] - h[0]) / d) * TETE), arr(e[1] + ((e[1] - h[1]) / d) * TETE)];
  const c = coude ?? milieu(e, PK_MAIN, BRAS, AVB, -1);
  const mG = loin(PK_MAIN, [4, 0]);
  return rond({
    tete, epaule: e, hanche: h,
    coudeD: c, mainD: PK_MAIN, coudeG: loin(c, [4, -1]), mainG: mG,
    genouD: sur(h, PK_CHEV, 0.5), chevilleD: PK_CHEV, piedD: [PK_CHEV[0] + 5, 110],
    genouG: loin(sur(h, PK_CHEV, 0.5)), chevilleG: loin(PK_CHEV), piedG: [PK_CHEV[0] + 9, 110],
  });
};
const pikeHaut = pike([60, 58]);
const pikeBas = pike([70, 84], [84, 84]);

// ── Vue de dessus (Y-T-W, gainage écart) : couché à plat ventre, tête à gauche ─
const D = { tete: 15, tronc: 44, cuisse: 26, tibia: 25, bras: 22, avb: 21 };
const DE: Pt = [52, 60], DH: Pt = [96, 60];
const dessus = (bras: { cD: Pt; mD: Pt; cG: Pt; mG: Pt }, jambeG = 4, jambeD = 4): Pose => {
  const jD = { g: va(DH, jambeD, D.cuisse), c: va(DH, jambeD, D.cuisse + D.tibia) };
  const jG = { g: va(DH, -jambeG, D.cuisse), c: va(DH, -jambeG, D.cuisse + D.tibia) };
  return rond({
    tete: [DE[0] - D.tete, 60], epaule: DE, hanche: DH, ...{ coudeD: bras.cD, mainD: bras.mD, coudeG: bras.cG, mainG: bras.mG },
    genouD: jD.g, chevilleD: jD.c, piedD: va(jD.c, jambeD, 5), genouG: jG.g, chevilleG: jG.c, piedG: va(jG.c, -jambeG, 5),
  });
};
// Bras à l'angle a (depuis l'axe vers la tête), tendus.
const brasDessus = (a: number) => ({
  cD: va(DE, 180 - a, D.bras), mD: va(DE, 180 - a, D.bras + D.avb),
  cG: va(DE, 180 + a, D.bras), mG: va(DE, 180 + a, D.bras + D.avb),
});
const ytwY = dessus(brasDessus(38));
const ytwT = dessus(brasDessus(90));
const ytwW = dessus({ cD: va(DE, 55, D.bras), mD: va(va(DE, 55, D.bras), 150, D.avb), cG: va(DE, -55, D.bras), mG: va(va(DE, -55, D.bras), -150, D.avb) });
// Planche sur les avant-bras vue de dessus : coudes sous les épaules, avant-bras vers l'avant.
const plancheDessus = (jG: number, jD: number) => dessus({ cD: [DE[0] + 2, 72], mD: [DE[0] - 18, 72], cG: [DE[0] + 2, 48], mG: [DE[0] - 18, 48] }, jG, jD);

// ── Pallof press (de face) : élastique accroché à un poteau sur la droite de l'écran ─
const PALLOF_ANCRE: Pt = [186, 52];
const pallof = (tendu: boolean): Pose => rond({
  ...faceDebout, hanche: [100, 72],
  genouD: [92, 90], chevilleD: [88, 108], piedD: [82, 110], genouG: [108, 90], chevilleG: [112, 108], piedG: [118, 110],
  ...(tendu
    ? { coudeD: [93, 47], mainD: [99, 49], coudeG: [107, 47], mainG: [101, 49] }
    : { coudeD: [84, 56], mainD: [97, 50], coudeG: [116, 56], mainG: [103, 50] }),
});

// ── Marche latérale (monster walk, de face) : demi-squat, pas chassés écartés ─
const crabe = (x: number, dD: number, dG: number, leveD = 0, leveG = 0): Pose => {
  const h: Pt = [x, 76], cD: Pt = [x - 16 + dD, 108 - leveD], cG: Pt = [x + 16 + dG, 108 - leveG];
  return rond({
    tete: [x, 27], epaule: [x, 41], hanche: h,
    coudeD: [x - 14, 58], mainD: [x - 6, 72], coudeG: [x + 14, 58], mainG: [x + 6, 72],
    genouD: [x - 17 + dD / 2, 92 - leveD / 2], chevilleD: cD, piedD: [cD[0] - 6, cD[1] + 2],
    genouG: [x + 17 + dG / 2, 92 - leveG / 2], chevilleG: cG, piedG: [cG[0] + 6, cG[1] + 2],
  });
};

// ── Cheville à l'élastique (assis, vu de face, jambes vers nous) ──────────
// Le pied droit (gauche de l'écran) tourne vers l'extérieur (éversion) ou
// l'intérieur (inversion) ; les mains tiennent l'élastique passé sous le pied.
const assisFace = (piedD: Pt): Pose => rond({
  tete: [100, 34], epaule: [100, 48], hanche: [100, 92],
  coudeD: [88, 68], mainD: [92, 82], coudeG: [112, 68], mainG: [108, 82],
  genouD: [88, 100], chevilleD: [82, 106], piedD,
  genouG: [112, 100], chevilleG: [118, 106], piedG: [119, 92],
});
const CH_ANCRE: Pt = [80, 90];

// ── Fentes latérales (de face), jambe droite (gauche de l'écran) qui plie ──
const fenteLat = rond({
  tete: [89, 44], epaule: [87, 58], hanche: [84, 90],
  coudeD: [74, 72], mainD: [84, 76], coudeG: [98, 72], mainG: [88, 76],
  genouD: [64, 92], chevilleD: [63, 108], piedD: [57, 110],
  genouG: [102, 99], chevilleG: [120, 108], piedG: [126, 110],
});

// ── Sauts patineur (de face) : réception sur la jambe droite, l'autre croise derrière ─
const patineur = rond({
  tete: [80, 38], epaule: [80, 52], hanche: [78, 84],
  coudeD: [66, 66], mainD: [60, 80], coudeG: [88, 66], mainG: [74, 76],
  genouD: [72, 96], chevilleD: [72, 108], piedD: [66, 110],
  genouG: [86, 99], chevilleG: [66, 104], piedG: [60, 101],
});
const patineurAir = rond({
  tete: [100, 14], epaule: [100, 28], hanche: [100, 62],
  coudeD: [88, 42], mainD: [84, 54], coudeG: [112, 42], mainG: [116, 54],
  genouD: [95, 80], chevilleD: [93, 96], piedD: [88, 99], genouG: [105, 80], chevilleG: [107, 96], piedG: [112, 99],
});

// ── Box jump (profil) : une boîte devant ──────────────────────────────────
const BOITE: [number, number, number, number][] = [[128, 90, 170, 90], [128, 90, 128, 110], [170, 90, 170, 110]];
const bjDebout = debout(96);
const bjArme = corps({ h: [86, 86], t: 38, cD: [97, 108], cG: [94, 108], mD: [72, 84], mG: [70, 83] });
const bjAir = corps({ h: [122, 56], t: 20, gD: [140, 58], cD: [136, 74], pD: [142, 80], gG: [137, 57], cG: [133, 73], pG: [139, 79], mD: [148, 34], mG: [145, 35] });
const bjReception = corps({ h: [134, 72], t: 34, cD: [150, 89], cG: [147, 89], mD: [168, 60], mG: [165, 61] });

// ── Rebonds sur un pied (profil, appui droit) ─────────────────────────────
const pendG = (c: Pt): Pt => [c[0] + 3, c[1] + 8];
const rebond = (dx: number, dy: number): Pose => corps({
  h: [100 + dx, 71 - dy], t: 6, cD: [102 + dx, 108 - dy], pD: dy ? surPointe([102 + dx, 108 - dy]) : aPlat([102 + dx, 108]),
  cG: [88 + dx, 90 - dy], pG: pendG([88 + dx, 90 - dy]), mD: [94 + dx, 66 - dy], mG: [113 + dx, 60 - dy],
});

// ── Relevés de pointes (dos au mur, les orteils montent) ──────────────────
const MUR_DOS: [number, number, number, number] = [86, 14, 86, 110];
const tibias = (haut: boolean): Pose => corps({
  h: [94, 70], t: -5, cD: [108, 108], cG: [105, 108], mD: [96, 70], mG: [93, 70],
  pD: haut ? [117, 97] : aPlat([108, 108]), pG: haut ? [114, 97] : aPlat([105, 108]),
});

// ── Genou au mur (profil, face au mur, pied droit devant) ─────────────────
const MUR_FACE: [number, number, number, number] = [152, 26, 152, 110];
const genouMur = (avance: boolean): Pose => corps({
  h: avance ? [126, 80] : [119, 78], t: 6, cD: [134, 108], cG: [98, 104], pG: surPointe([98, 104]),
  mD: [150, 52], mG: [150, 55],
});

// ── Figure 4 (sur le dos, tête à gauche) : cheville droite sur le genou gauche ─
const figure4 = (k: number): Pose => {
  const h: Pt = [104, 104], e: Pt = [48, 104];
  // Cuisse gauche ramenée vers la poitrine, tibia à l'horizontale.
  const gG = va(h, -108 - k, CUISSE), cG = va(gG, 4, TIBIA - 4);
  // Cheville droite posée sur la cuisse gauche, genou droit ouvert vers nous (raccourci).
  const cD = sur(gG, h, 0.2), gD = va(h, -38 + k * 0.3, 30);
  const m: Pt = sur(gG, h, 0.45);
  const c = milieu(e, m, BRAS, AVB, -1);
  return rond({
    tete: [30, 101], epaule: e, hanche: h,
    coudeD: c, mainD: m, coudeG: loin(c, [3, -1]), mainG: loin(m, [3, -1]),
    genouD: gD, chevilleD: cD, piedD: va(cD, 200, 9),
    genouG: loin(gG, [3, 0]), chevilleG: loin(cG, [3, 0]), piedG: loin(va(cG, -95, 8), [3, 0]),
  });
};

// ── Torsion assise (de face, en tailleur) : le buste tourne vers la droite ──
const tailleur = {
  hanche: [100, 102] as Pt,
  genouD: [70, 98] as Pt, chevilleD: [106, 106] as Pt, piedD: [114, 106] as Pt,
  genouG: [130, 98] as Pt, chevilleG: [94, 104] as Pt, piedG: [86, 104] as Pt,
};
const torsion = (k: number): Pose => rond({
  ...tailleur, tete: [100 - 5 * k, 44], epaule: [100 - 2 * k, 58],
  // Main droite posée au sol derrière (côté droit), main gauche sur le genou droit.
  coudeD: [84 - 2 * k, 78], mainD: [76 - 2 * k, 100], coudeG: [96 - 6 * k, 80], mainG: [76 - 2 * k, 94],
});
const tailleurDroit = rond({ ...tailleur, tete: [100, 44], epaule: [100, 58], coudeD: [86, 78], mainD: [82, 96], coudeG: [114, 78], mainG: [118, 96] });

// ── Ouvertures thoraciques (quatre pattes, profil) : le bras droit monte au ciel,
// le regard le suit.
const ouvThor = (() => {
  const e = q0.epaule, c = va(e, -96, BRAS), m = va(e, -96, BRAS + AVB);
  return { ...q0, coudeD: c, mainD: m, tete: va(e, 238, TETE) };
})();

// ── 3 pointes latéral (de face) : avant-bras + deux pieds décalés, le bassin plonge ─
const troisPointes = (bassin: number): Pose => {
  const e: Pt = [40, 80], c: Pt = [166, 104];
  const h: Pt = [arr(e[0] + (c[0] - e[0]) * TRONC / 130 - bassin * 0.15), arr(e[1] + (c[1] - e[1]) * TRONC / 130 + bassin)];
  const cG: Pt = [154, 106];
  return rond({
    tete: va(e, 186, TETE), epaule: e, hanche: h,
    coudeD: [40, 106], mainD: [60, 107], coudeG: [48, 90], mainG: [60, h[1] - 6],
    genouD: sur(h, c, 0.5), chevilleD: c, piedD: va(c, 70, 7), genouG: sur(h, cG, 0.5), chevilleG: cG, piedG: va(cG, 70, 7),
  });
};

// ── La reconnaissance des intitulés ───────────────────────────────────────
const s = sansAccent;
// Rien avec du matériel lourd : c'est la famille « salle » / « haltères ».
const lourd = (l: string) => /haltere|kettle|\bkb\b|barre|machine|poulie|cable/.test(s(l)) && !/elasti|ou cable/.test(s(l));
const si = (re: RegExp, sauf?: RegExp) => (l: string) => re.test(s(l)) && !(sauf && sauf.test(s(l))) && !lourd(l);

const estChien = si(/chien d.?arret|bird.?dog/);
const estChat = si(/chat.?vache|cat.?cow|dos rond.{0,12}dos creux/);
const estOursPlanche = si(/(planche|gainage|position) (de l.?)?ours|bear (plank|hold)/);
const estOurs = si(/(marche|deplacement)s? (de l.?)?ours|\bbear crawl|\bours\b/);
const estChenille = si(/chenille|inch ?worm|walk ?out/);
const estBalLat = si(/(balance|balancier|leg swing)\w*.*(latera|cote)/);
const estBalance = si(/balance\w* (de |des )?jambes?|balancier|leg swings?/);
const estAbdCouche = si(/abduction/, /debout/);
const estAbdCouche2 = (l: string) => estAbdCouche(l) && /allonge|couche|au sol|sur le cote|lying/.test(s(l));
const estCoquillage = si(/coquillage|clam ?shell|palourde/);
const estHydrant = si(/fire ?hydrant|borne (a |d.)?incendie|(abduction|ouverture)s? (de )?(la )?hanche.*(4 pattes|quatre pattes|quadrupedie)/);
const estDonkey = si(/donkey|ruade|kick ?back.*(fess|pattes|quadru)|(fess|glute)\w*.*kick ?back|coup de pied (de )?(l.)?ane/, /triceps/);
const estCopen = si(/copenhag/);
const estNordique = si(/nordi(c|que)s?\b(?!.*marche)|nordic (hamstring|curl)/, /marche|walking|ski/);
const estPike = si(/pike|pompes? (en )?(pique|piquee|v invers)/);
const estYTW = si(/\by[- ]?t[- ]?w\b|\bytw\b/);
const estPallof = si(/pal+of+/);
const estMonster = si(/monster ?walk|marche (laterale|en crabe|du crabe)|crab walk|(pas|deplacements?) laterau?x? .*(elasti|bande)/);
const estEversion = si(/eversion/);
const estInversion = si(/\binversion\b/);
const estFenteLat = si(/fentes? (lat|sur le cote|de cote)|(lateral|side) lunge|cossack/);
const estPatineur = si(/patineur|skater/);
const estBoxJump = si(/box ?jump|saut\w* sur (une |la |le )?(boite|box|caisse|plinth|banc)/);
const estRebond = si(/rebonds? sur (un |une |le |la )?(seul )?(pied|jambe)/);
const estSautAvAr = si(/saut\w* (en )?avant.?(et )?.?arriere.*(une |1 )?(jambe|pied)|(jambe|pied).*saut\w* avant.?arriere/);
const estTibias = si(/releve\w* (de |des )?(orteils|pointes?)(?! de(s)? pied)|tibia\w* (anterieur|releve)|toe raise|releve\w* (de |des )?tibia|releveurs?\b/, /mollet|genou/);
const estGenouMur = si(/genou.?(au|contre le|vers le).?mur|knee.?to.?wall/);
const estFigure4 = si(/figure.?(4|quatre)|piriform|pyramidal|etir\w* (des |du )?fess|fess\w* .{0,6}etir/);
const estTorsion = si(/(etir\w* (des )?abdo\w*.*(rotation|assis|torsion))|torsion (assise|du buste|vertebrale)|rotation assise/);
const estOuvThor = si(/ouvertures? thoracique|open ?book|livre ouvert|thread the needle/);
const estTroisPointes = si(/\b3\s*-?\s*pointes?\b|trois pointes?/);
const estGainageEcart = si(/gainage (avec )?(un )?ecart (des |de )?jambes?|gainage.*ecart (des |de )?jambes?/, /saut/);

// Les trois versions d'un mouvement : côté gauche, côté droit, sans côté.
// `poses` sont dessinées pour le côté `c` ; l'autre côté est le miroir
// (profil : on échange les membres ; face : on retourne aussi le dessin).
function troisCotes(o: {
  id: string; nom: string; test: (l: string) => boolean; poses: Pose[]; sequence: [number, number, number][];
  c: "G" | "D"; membre: "jambe" | "bras"; face?: boolean; decor?: [number, number, number, number][];
  charge?: Mouvement["charge"]; ancre?: Pt;
  sansCote?: { poses: Pose[]; sequence: [number, number, number][] };
}): Mouvement[] {
  const miroir = o.face ? miroirX : miroirMembres;
  const decorM = o.face && o.decor ? o.decor.map(miroirTrait) : o.decor;
  const ancreM: Pt | undefined = o.face && o.ancre ? [200 - o.ancre[0], o.ancre[1]] : o.ancre;
  const base = { sequence: o.sequence, face: o.face, charge: o.charge };
  const version = (c: "G" | "D"): Mouvement => ({
    ...base, id: `${o.id}-${c === "G" ? "gauche" : "droite"}`, nom: `${o.nom}, ${c === "G" ? "gauche" : "droite"}`,
    reconnait: (l) => o.test(l) && cote(l) === c, travail: `${o.membre}${c}` as Membre,
    poses: c === o.c ? o.poses : o.poses.map(miroir),
    decor: c === o.c ? o.decor : decorM, ancre: c === o.c ? o.ancre : ancreM,
  });
  return [
    version("G"), version("D"),
    { ...base, id: o.id, nom: o.nom, reconnait: o.test, poses: o.sansCote?.poses ?? o.poses, sequence: o.sansCote?.sequence ?? o.sequence, travail: o.sansCote ? undefined : (`${o.membre}${o.c}` as Membre), decor: o.decor, ancre: o.ancre },
  ];
}

const TENU: [number, number, number][] = [[0, 0, 500], [1, 1200, 500], [0, 1200, 0]];
const ALLER_RETOUR: [number, number, number][] = [[0, 0, 300], [1, 800, 500], [0, 800, 0]];

export const RENFO: Mouvement[] = [
  // Libellés très précis d'abord.
  {
    id: "trois-pointes-lateral", nom: "Gainage latéral 3 pointes", face: true, reconnait: estTroisPointes,
    poses: [troisPointes(0), troisPointes(10)], sequence: [[0, 0, 300], [1, 900, 200], [0, 900, 0]],
  },
  {
    id: "gainage-ecart-jambes", nom: "Gainage, écart de jambe", face: true, reconnait: estGainageEcart,
    poses: [plancheDessus(4, 4), plancheDessus(38, 4), plancheDessus(4, 38)],
    sequence: [[0, 0, 300], [1, 700, 300], [0, 700, 300], [2, 700, 300], [0, 700, 0]],
  },
  // Quatre pattes.
  ...troisCotes({
    id: "chien-arret", nom: "Chien d'arrêt", test: estChien, c: "G", membre: "jambe",
    poses: [q0, chien(true)], sequence: [[0, 0, 300], [1, 900, 900], [0, 800, 0]],
    sansCote: { poses: [q0, chien(true), chien(false)], sequence: [[0, 0, 300], [1, 900, 900], [0, 800, 300], [2, 900, 900], [0, 800, 0]] },
  }),
  {
    id: "chat-vache", nom: "Chat-vache", reconnait: estChat,
    poses: [chat, vache], sequence: [[0, 0, 600], [1, 1500, 600], [0, 1500, 0]],
  },
  {
    id: "planche-ours", nom: "Planche de l'ours", reconnait: estOursPlanche,
    poses: [oursGenouxSol, oursPose], sequence: [[0, 0, 500], [1, 700, 1600], [0, 700, 0]],
  },
  {
    id: "marche-ours", nom: "Marche de l'ours", reconnait: estOurs,
    poses: [oursA, oursAB, oursB, oursBA],
    sequence: [[0, 0, 100], [1, 300, 0], [2, 300, 100], [3, 300, 0], [0, 300, 0]],
  },
  ...troisCotes({
    id: "donkey-kick", nom: "Donkey kick", test: estDonkey, c: "D", membre: "jambe",
    poses: [q0, donkey], sequence: ALLER_RETOUR,
  }),
  ...troisCotes({
    id: "fire-hydrant", nom: "Fire hydrant", test: estHydrant, c: "G", membre: "jambe", face: true,
    poses: [derriere(false), derriere(true)], sequence: ALLER_RETOUR,
  }),
  // Couché sur le côté.
  ...troisCotes({
    id: "coquillage", nom: "Coquillage", test: estCoquillage, c: "G", membre: "jambe", face: true,
    poses: [coquillage(false), coquillage(true)], sequence: ALLER_RETOUR,
  }),
  ...troisCotes({
    id: "abduction-couche", nom: "Abduction couché sur le côté", test: estAbdCouche2, c: "G", membre: "jambe", face: true,
    poses: [surLeCote(0), surLeCote(34)], sequence: ALLER_RETOUR,
  }),
  ...troisCotes({
    id: "copenhague", nom: "Adducteurs Copenhague", test: estCopen, c: "G", membre: "jambe", face: true, decor: BANC,
    poses: [copenhague(false), copenhague(true)], sequence: [[0, 0, 400], [1, 900, 700], [0, 900, 0]],
  }),
  // Au sol, divers.
  {
    id: "ischios-nordiques", nom: "Ischios nordiques", reconnait: estNordique, decor: [[34, 99, 50, 99]],
    poses: [nordique(-90, null), nordique(-40, null), nordique(-16, [112, 100])],
    sequence: [[0, 0, 400], [1, 1800, 0], [2, 1200, 300], [0, 1200, 0]],
  },
  {
    id: "pompes-pike", nom: "Pompes pike", reconnait: estPike,
    poses: [pikeHaut, pikeBas], sequence: [[0, 0, 300], [1, 900, 200], [0, 800, 0]],
  },
  {
    id: "y-t-w", nom: "Y-T-W", face: true, reconnait: estYTW,
    poses: [ytwY, ytwT, ytwW], sequence: [[0, 0, 700], [1, 700, 700], [2, 700, 700], [0, 700, 0]],
  },
  ...troisCotes({
    id: "etirement-figure-4", nom: "Étirement fessier (figure 4)", test: estFigure4, c: "D", membre: "jambe",
    poses: [figure4(0), figure4(10)], sequence: TENU,
  }),
  ...troisCotes({
    id: "torsion-assise", nom: "Torsion assise", test: estTorsion, c: "D", membre: "bras", face: true,
    poses: [tailleurDroit, torsion(1)], sequence: [[0, 0, 300], [1, 1000, 1200], [0, 1000, 0]],
    sansCote: { poses: [tailleurDroit, torsion(1), miroirX(torsion(1))], sequence: [[0, 0, 300], [1, 1000, 1200], [0, 1000, 300], [2, 1000, 1200], [0, 1000, 0]] },
  }),
  ...troisCotes({
    id: "ouvertures-thoraciques", nom: "Ouvertures thoraciques", test: estOuvThor, c: "D", membre: "bras",
    poses: [q0, ouvThor], sequence: [[0, 0, 300], [1, 900, 500], [0, 900, 0]],
    sansCote: { poses: [q0, ouvThor, miroirMembres(ouvThor)], sequence: [[0, 0, 300], [1, 900, 500], [0, 900, 300], [2, 900, 500], [0, 900, 0]] },
  }),
  // Debout.
  {
    id: "chenille", nom: "Chenille", reconnait: estChenille,
    poses: [chDebout, chPlie, chMilieu, chPlanche],
    sequence: [[0, 0, 200], [1, 700, 150], [2, 600, 100], [3, 600, 400], [2, 600, 100], [1, 600, 150], [0, 700, 0]],
  },
  {
    id: "balances-jambes-lateraux", nom: "Balancés de jambes latéraux", face: true, reconnait: estBalLat,
    poses: [balLat(-30), balLat(22)], sequence: [[0, 0, 60], [1, 450, 60], [0, 450, 0]], travail: "jambeD",
  },
  {
    id: "balances-jambes", nom: "Balancés de jambes", reconnait: estBalance, decor: [POTEAU],
    poses: [balance(-28), balance(58)], sequence: [[0, 0, 60], [1, 500, 60], [0, 500, 0]], travail: "jambeD",
  },
  {
    id: "pallof-press", nom: "Pallof press", face: true, reconnait: estPallof,
    charge: "elastique", ancre: PALLOF_ANCRE, decor: [[190, 20, 190, 110]],
    poses: [pallof(false), pallof(true)], sequence: [[0, 0, 400], [1, 700, 900], [0, 700, 0]],
  },
  {
    id: "marche-laterale-elastique", nom: "Marche latérale (élastique)", face: true, reconnait: estMonster,
    poses: [crabe(106, 0, 0), crabe(103, -10, 0, 5), crabe(100, -12, 0), crabe(97, -6, -8, 0, 5), crabe(94, 0, 0)],
    sequence: [[0, 0, 100], [1, 300, 0], [2, 300, 100], [3, 300, 0], [4, 300, 100], [3, 300, 0], [2, 300, 100], [1, 300, 0], [0, 300, 0]],
  },
  {
    id: "eversion-elastique", nom: "Éversion de cheville (élastique)", face: true, reconnait: estEversion,
    charge: "elastique", ancre: CH_ANCRE, travail: "jambeD",
    poses: [assisFace([81, 92]), assisFace([69, 98])], sequence: ALLER_RETOUR,
  },
  {
    id: "inversion-elastique", nom: "Inversion de cheville (élastique)", face: true, reconnait: estInversion,
    charge: "elastique", ancre: CH_ANCRE, travail: "jambeD",
    poses: [assisFace([81, 92]), assisFace([94, 98])], sequence: ALLER_RETOUR,
  },
  ...troisCotes({
    id: "fente-laterale", nom: "Fente latérale", test: estFenteLat, c: "D", membre: "jambe", face: true,
    poses: [faceDebout, fenteLat], sequence: [[0, 0, 300], [1, 900, 300], [0, 800, 0]],
    sansCote: { poses: [faceDebout, fenteLat, miroirX(fenteLat)], sequence: [[0, 0, 300], [1, 900, 300], [0, 800, 300], [2, 900, 300], [0, 800, 0]] },
  }),
  {
    id: "sauts-patineur", nom: "Sauts patineur", face: true, reconnait: estPatineur,
    poses: [patineur, patineurAir, miroirX(patineur)],
    sequence: [[0, 0, 200], [1, 250, 0], [2, 250, 200], [1, 250, 0], [0, 250, 0]],
  },
  {
    id: "box-jump", nom: "Box jump", reconnait: estBoxJump, decor: BOITE,
    poses: [bjDebout, bjArme, bjAir, bjReception],
    sequence: [[0, 0, 300], [1, 400, 100], [2, 250, 0], [3, 250, 500], [0, 600, 0]],
  },
  ...troisCotes({
    id: "saut-avant-arriere-une-jambe", nom: "Sauts avant-arrière sur une jambe", test: estSautAvAr, c: "D", membre: "jambe",
    poses: [rebond(-8, 0), rebond(0, 7), rebond(8, 0)], sequence: [[0, 0, 60], [1, 150, 0], [2, 150, 60], [1, 150, 0], [0, 150, 0]],
  }),
  ...troisCotes({
    id: "rebond-un-pied", nom: "Rebonds sur un pied", test: estRebond, c: "D", membre: "jambe",
    poses: [rebond(0, 0), rebond(0, 6)], sequence: [[0, 0, 40], [1, 170, 30], [0, 170, 0]],
  }),
  {
    id: "releves-pointes", nom: "Relevés de pointes (tibias)", reconnait: estTibias, decor: [MUR_DOS],
    poses: [tibias(false), tibias(true)], sequence: [[0, 0, 300], [1, 600, 400], [0, 700, 0]],
  },
  ...troisCotes({
    id: "genou-au-mur", nom: "Mobilité genou-au-mur", test: estGenouMur, c: "D", membre: "jambe", decor: [MUR_FACE],
    poses: [genouMur(false), genouMur(true)], sequence: [[0, 0, 300], [1, 800, 500], [0, 800, 0]],
  }),
];

// Les outils et gabarits, repris par la famille « mobilité » (lib/mouvements/mobilite.ts).
export { va, milieu, loin, rond, corps, articule, L, q0, troisCotes, miroirX, CUISSE, TIBIA, lourd };
