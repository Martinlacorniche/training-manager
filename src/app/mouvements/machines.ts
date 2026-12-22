// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements/machines.ts — garder les deux identiques.
import { type Mouvement, type Pose, type Pt, sansAccent } from "./base";
import {
  corps, tronc, L, rond, si, surLeDos,
  presseBas, presseHaut, MACHINE_PRESSE, extensionBas, extensionHaut,
} from "./salle";

// ─────────────────────────────────────────────────────────────────────────
// Les MACHINES de la salle (09/12/2026) : chaque mouvement a son décor (siège,
// dossier, pad, colonne de poids, câble) pour qu'on reconnaisse l'appareil du
// premier coup d'œil. Même méthode que salle.ts (`corps`, `tronc`), profil vers
// la droite ; abducteurs, adducteurs, pec deck et élévations latérales sont vus
// de FACE (les deux côtés bougent ensemble).
// Le décor est fixe : ce qui bouge avec le corps (pads, poignées) n'y figure pas.
// ─────────────────────────────────────────────────────────────────────────

const RAD = Math.PI / 180;
type Trait = [number, number, number, number];
const n = sansAccent;
const t4 = (a: Pt, b: Pt): Trait => [a[0], a[1], b[0], b[1]];
// Une colonne de poids : deux montants et quelques plaques.
const pile = (x: number, y1: number, y2 = 109): Trait[] => {
  const lignes: Trait[] = [[x, y1, x, y2], [x + 7, y1, x + 7, y2]];
  for (let y = y1 + 6; y < y2 - 2; y += 9) lignes.push([x, y, x + 7, y]);
  return lignes;
};

// Assis de profil : hanche (84, 90), genoux à 90°, pieds au sol.
const HA: Pt = [84, 90];
const assis = (o: { t?: number; tt?: number; mD: Pt; coD?: Pt; sc?: 1 | -1; h?: Pt }): Pose => {
  const h = o.h ?? HA;
  return corps({ h, t: o.t ?? -4, tt: o.tt, gD: [h[0] + 20, h[1] - 2], gG: [h[0] + 18, h[1] - 2], cD: [h[0] + 21, 107], cG: [h[0] + 18, 107], pD: [h[0] + 30, 109], pG: [h[0] + 27, 109], mD: o.mD, coD: o.coD, sc: o.sc, d: [-2, 0] });
};
// Siège, dossier (parallèle au buste, derrière), socle.
const siege = (h: Pt = HA, t = -4, largeur = 32): Trait[] => {
  const r = tronc(h, t);
  const a = rond(r.pt(-6, -9)), b = rond(r.pt(L.tronc + 4, -9));
  return [t4(a, b), [h[0] - 12, h[1] + 5, h[0] - 12 + largeur, h[1] + 5], [h[0] + 4, h[1] + 5, h[0] + 4, 109], [h[0] - 22, 109, h[0] + 46, 109]];
};

// ── Hack squat : dos calé sur le dossier incliné, pieds sur la plateforme inclinée ──
// Le dossier glisse sur un rail penché en arrière ; les pieds restent en place,
// les genoux passent de presque tendus à 90 °.
const HK_T = -15, HK_U: Pt = [Math.sin(HK_T * RAD), -Math.cos(HK_T * RAD)];
const HK_B: Pt = [90, 82];                       // hanche en bas
const HK_PIED: Pt = [114, 102];                  // le dessous du pied, sur la plateforme
const HK_PLAT: Pt = [0.92, -0.39];               // pente de la plateforme (~23 °)
const HK_CHEV: Pt = [HK_PIED[0] - 2, HK_PIED[1] - 5];
const hack = (d: number): Pose => {
  const h: Pt = rond([HK_B[0] + HK_U[0] * d, HK_B[1] + HK_U[1] * d]);   // d = 0 en bas, 15 en haut
  const r = tronc(h, HK_T);
  return corps({
    h, t: HK_T, cD: HK_CHEV, cG: [HK_CHEV[0] - 3, HK_CHEV[1] + 1],
    pD: rond([HK_PIED[0] + HK_PLAT[0] * 9, HK_PIED[1] + HK_PLAT[1] * 9]), pG: rond([HK_PIED[0] + HK_PLAT[0] * 6, HK_PIED[1] + HK_PLAT[1] * 6 + 1]),
    mD: rond(r.pt(L.tronc - 8, 9)), sc: 1,
  });
};
const hackBas = hack(0), hackHaut = hack(17);
const DECOR_HACK: Trait[] = (() => {
  const bas = tronc(hackBas.hanche, HK_T), haut = tronc(hackHaut.hanche, HK_T);
  const dos0 = rond(bas.pt(-16, -9)), dos1 = rond(haut.pt(L.tronc + 14, -9));
  return [
    t4(dos0, dos1), [dos0[0] + 3, dos0[1] - 2, dos0[0] + 3, 109], [dos0[0] - 6, 109, dos0[0] + 16, 109],            // le dossier et son rail
    [96, 108, 142, 90], [142, 90, 142, 109],                                                                          // la plateforme inclinée
    [dos1[0] - 2, dos1[1] + 3, dos1[0] + 12, dos1[1] - 3],                                                            // le repose-tête
  ];
})();

// ── Presse à une jambe : la jambe libre repose au sol, sur le côté ──
const librePresse = { genouG: [99, 88] as Pt, chevilleG: [110, 106] as Pt, piedG: [119, 108] as Pt };
const presse1Haut: Pose = { ...presseHaut, ...librePresse }, presse1Bas: Pose = { ...presseBas, ...librePresse };

// ── Mollets à la presse : jambes tendues, la pointe des pieds pousse le plateau ──
const RAIL: Pt = [Math.cos(-40 * RAD), Math.sin(-40 * RAD)];
const molletPresse = (dist: number, pointe: number): Pose => {
  const base = presseHaut.hanche;
  const c: Pt = [base[0] + RAIL[0] * dist, base[1] + RAIL[1] * dist];
  const perp: Pt = [RAIL[1] * 9, -RAIL[0] * 9];
  const along: Pt = [RAIL[0] * 9, RAIL[1] * 9];
  const p: Pt = rond([c[0] + perp[0] * (1 - pointe) + along[0] * pointe, c[1] + perp[1] * (1 - pointe) + along[1] * pointe]);
  const c2 = rond(c);
  return { ...presseHaut, genouD: presseHaut.genouD, chevilleD: c2, piedD: p, genouG: presseHaut.genouG, chevilleG: [c2[0] - 3, c2[1] + 2], piedG: [p[0] - 3, p[1] + 2] };
};
const molletPresseBas = molletPresse(40, 0), molletPresseHaut = molletPresse(42, 0.8);

// ── Machine à fessiers (hip thrust machine) : haut du dos sur le banc, pieds à plat sur la plateforme ──
// Les épaules restent posées ; le bassin descend vers le sol puis monte sous le boudin de la ceinture,
// jusqu'à ce que le dos et les cuisses soient à l'horizontale, les tibias à la verticale.
const KT = 1.2, EPF: Pt = [58, 80];
const fessiers = (angle: number): Pose => {
  const lt = L.tronc * KT, a = angle * RAD;
  const h: Pt = [Math.round(EPF[0] + lt * Math.cos(a)), Math.round(EPF[1] + lt * Math.sin(a))];
  return corps({ k: KT, h, t: -90 + angle, tt: -90, cD: [123, 104], cG: [120, 104], pD: [132, 106], pG: [129, 106], mD: [72, 71], sc: -1, d: [3, -1] });
};
const fessiersBas = fessiers(30), fessiersHaut = fessiers(0);
const DECOR_FESSIERS: Trait[] = (() => {
  const x = fessiersHaut.hanche[0], y = fessiersHaut.hanche[1];
  return [
    [30, 87, 68, 87], [36, 87, 36, 109], [62, 87, 62, 109],                              // le banc
    [x - 9, y - 11, x + 9, y - 11], [x - 9, y - 15, x + 9, y - 15],                      // le boudin sur le bassin
    [x, y - 15, x, 54], [x, 54, 150, 54],                                                // le bras de levier jusqu'à la pile
    [114, 107, 144, 107], ...pile(150, 42),                                              // la plateforme et les poids
  ];
})();

// ── Kick-back à la poulie : mains sur la barre, le câble tient la cheville ──
const KBH: Pt = [92, 76], KBT = 28;
const kick = (gD: Pt, cD: Pt, pD: Pt): Pose =>
  corps({ h: KBH, t: KBT, gD, cD, pD, cG: [93, 108], pG: [102, 110], mD: [126, 66], sc: 1, d: [-3, 0] });
const kickAvant = kick([102, 93], [91, 109], [100, 111]);
const kickArriere = kick([73, 83], [55, 90], [53, 98]);
const DECOR_KICK: Trait[] = [[126, 62, 126, 109], [122, 62, 130, 62], ...pile(160, 40)];

// ── Relevé de genou à la poulie (21/12/2026) : debout, le câble part de la poulie basse
// derrière et tient la cheville ; on monte le genou devant jusqu'à la hanche. ──
const RGH: Pt = [100, 70];
const releveGenou = (gD: Pt | undefined, cD: Pt, pD?: Pt): Pose =>
  corps({ h: RGH, t: 0, gD, cD, pD, gG: [100, 89], cG: [99, 108], pG: [108, 110], mD: [106, 68], sc: 1, d: [-2, 0] });
const genouBas = releveGenou(undefined, [94, 108]);
const genouHaut = releveGenou([119, 66], [121, 85], [129, 84]);
const DECOR_GENOU: Trait[] = [[62, 40, 62, 109], [58, 40, 66, 40], ...pile(44, 40), [40, 109, 140, 109]];

// ── Vus de face, assis : abducteurs, adducteurs ──
const faceAssis = (kx: number, ax: number): Pose => {
  const s = (d: 1 | -1) => ({ genou: [100 + d * kx, 82] as Pt, cheville: [100 + d * ax, 105] as Pt, pied: [100 + d * (ax + 6), 109] as Pt });
  const D = s(-1), G = s(1);
  return {
    tete: [100, 24], epaule: [100, 38], hanche: [100, 72],
    coudeD: [90, 54], mainD: [88, 70], genouD: D.genou, chevilleD: D.cheville, piedD: D.pied,
    coudeG: [110, 54], mainG: [112, 70], genouG: G.genou, chevilleG: G.cheville, piedG: G.pied,
  };
};
const abdFerme = faceAssis(11, 12), abdOuvert = faceAssis(27, 30);
const BASE_ABD: Trait[] = [[70, 80, 130, 80], [100, 80, 100, 109], [62, 109, 138, 109], [100, 36, 100, 72], [58, 56, 58, 109], [142, 56, 142, 109], [58, 56, 68, 56], [132, 56, 142, 56]];
// Les pads : dehors pour les abducteurs (ils butent sur l'extérieur des genoux), dedans pour les adducteurs.
const DECOR_ABD: Trait[] = [...BASE_ABD, [66, 74, 66, 92], [134, 74, 134, 92]];
const DECOR_ADD: Trait[] = [...BASE_ABD, [78, 74, 78, 92], [122, 74, 122, 92]];

// ── Leg curl assis : cuisses calées sous le boudin, on plie les jambes vers l'arrière ──
const DECOR_CURL_ASSIS: Trait[] = [[74, 88, 106, 88], [74, 88, 69, 50], [90, 88, 90, 109], [96, 76, 114, 76], [118, 90, 130, 90], [130, 90, 134, 109]];

// ── Mollets assis : cuisses sous le boudin, la pointe des pieds sur la cale ──
const molletsA = (talon: number): Pose => corps({
  h: [78, 82], t: -4, gD: [98, 82], gG: [96, 82], cD: [101, talon], cG: [99, talon], pD: [111, talon === 100 ? 103 : 101 + 4], pG: [109, talon === 100 ? 103 : 105], mD: [96, 76], sc: 1, d: [-2, 0],
});
const molletsAssisBas = molletsA(101), molletsAssisHaut = molletsA(93);
const DECOR_MOLLETS_ASSIS: Trait[] = [[62, 88, 92, 88], [72, 88, 72, 109], [88, 70, 112, 70], [112, 70, 112, 62], [106, 104, 130, 104], [130, 104, 130, 109], ...pile(150, 44)];

// ── Chest press (développé machine) : assis, dos au dossier, les poignées partent du buste ──
const chestPress = (mD: Pt, coD: Pt): Pose => assis({ mD, coD, sc: 1 });
const chestPressDebut = chestPress([98, 59], [72, 62]);
const chestPressFin = chestPress([116, 58], [100, 60]);
const DECOR_CHEST: Trait[] = [...siege(), ...pile(50, 28), [117, 50, 117, 66]];

// ── Pec deck (butterfly) : de face, forearms verticaux sur les pads, les coudes se rejoignent ──
const pecDeck = (cx: number, cy: number): Pose => ({
  ...faceAssis(14, 15),
  coudeD: [100 - cx, cy], mainD: [100 - cx, cy - 12], coudeG: [100 + cx, cy], mainG: [100 + cx, cy - 12],
});
const pecOuvert = pecDeck(22, 46), pecFerme = pecDeck(8, 52);
const DECOR_PEC: Trait[] = [[72, 80, 128, 80], [100, 80, 100, 109], [62, 109, 138, 109], [100, 36, 100, 72], [62, 24, 62, 109], [138, 24, 138, 109], [62, 24, 74, 24], [126, 24, 138, 24], [76, 30, 76, 48], [124, 30, 124, 48]];

// ── Développé épaules à la machine : on pousse les poignées vers le haut ──
const epauleDebut = assis({ t: 0, mD: [92, 50], coD: [88, 64], sc: 1 });
const epauleFin = assis({ t: 0, mD: [96, 26], sc: 1 });
const DECOR_EPAULES: Trait[] = [...siege(HA, 0), ...pile(50, 20), [98, 20, 98, 34], [92, 20, 104, 20]];

// ── Élévations latérales à la machine ou à la poulie : de face, bras tendus de chaque côté ──
const lateral = (cx: number, cy: number, mx: number, my: number): Pose => ({
  ...faceAssis(16, 17),
  coudeD: [100 - cx, cy], mainD: [100 - mx, my], coudeG: [100 + cx, cy], mainG: [100 + mx, my],
});
const lateralBas = lateral(9, 56, 13, 71), lateralHaut = lateral(18, 40, 34, 38);
const DECOR_LATERAL: Trait[] = [[72, 80, 128, 80], [100, 80, 100, 109], [62, 109, 138, 109], [58, 36, 58, 109], [142, 36, 142, 109], [58, 36, 68, 36], [132, 36, 142, 36]];

// ── Rowing assis à la machine : poitrine contre le pad, on ramène les poignées vers soi ──
const rowM = (mD: Pt, coD: Pt): Pose => assis({ t: 8, mD, coD, sc: -1 });
const rowTendu = rowM([120, 60], [102, 59]);
const rowTire = rowM([96, 64], [68, 66]);
const DECOR_ROW: Trait[] = [...siege(HA, 8), [104, 50, 104, 76], [104, 76, 124, 109], [128, 52, 128, 66], [122, 66, 134, 66]];

// ── Pull-over à la poulie (bras tendus) : on ramène la poignée de haut en bas devant soi ──
const POULIE_PULL: Pt = [150, 8];
const pull = (mD: Pt): Pose => corps({ h: [88, 70], t: 22, cD: [91, 108], cG: [86, 108], mD, mG: [mD[0] - 2, mD[1]], sc: -1, gD: [97, 90], gG: [93, 90] });
const pullHaut = pull([128, 26]), pullBas = pull([102, 78]);
const DECOR_PULL: Trait[] = [[150, 8, 150, 109], [136, 8, 150, 8], ...pile(156, 30).slice(0, 2)];

// ── Curl biceps à la poulie basse : coudes collés, la poignée monte vers l'épaule ──
const bras = (h: Pt, t: number, ang: number): Pose => {
  const ep = tronc(h, t).ep, co: Pt = [ep[0] + 3, ep[1] + 17];
  const main: Pt = rond([co[0] + 16 * Math.sin(ang * RAD), co[1] + 16 * Math.cos(ang * RAD)]);
  return corps({ h, t, cD: [h[0] + 3, 108], cG: [h[0] - 4, 108], mD: main, coD: rond(co), d: [-3, 0] });
};
const curlBas = bras([96, 70], 2, 75), curlHaut = bras([96, 70], 2, 150);
const POULIE_BASSE_CURL: Pt = [168, 100];
const DECOR_CURL: Trait[] = [[168, 100, 168, 109], ...pile(168, 40).map(([a, b, c, d]) => [a + 6, b, c + 6, d] as Trait).slice(0, 2), [160, 100, 176, 100]];

// ── Triceps à la poulie haute (pushdown) : coudes collés, on tend les bras vers le bas ──
const tri = (ang: number): Pose => {
  const h: Pt = [94, 70], ep = tronc(h, 10).ep, co: Pt = [ep[0] + 1, ep[1] + 17];
  const main: Pt = rond([co[0] + 16 * Math.sin(ang * RAD), co[1] + 16 * Math.cos(ang * RAD)]);
  return corps({ h, t: 10, cD: [97, 108], cG: [91, 108], mD: main, coD: rond(co), d: [-3, 0] });
};
const triHaut = tri(115), triBas = tri(8);
const POULIE_HAUTE_TRI: Pt = [136, 10];
const DECOR_TRI: Trait[] = [[136, 10, 136, 109], [128, 10, 144, 10], ...pile(146, 28).slice(0, 2)];

// ── Crunch à la machine : assis, mains aux poignées près de la tête, on enroule le buste ──
const crunch = (t: number): Pose => {
  const r = tronc(HA, t);
  return assis({ t, tt: t + (t > 0 ? 12 : 0), mD: rond(r.pt(L.tronc + 12, 3)), coD: rond(r.pt(L.tronc - 2, 14)), sc: 1 });
};
const crunchHaut = crunch(-6);
const crunchBas = crunch(32);
const DECOR_CRUNCH: Trait[] = [...siege(HA, -6, 28), [110, 86, 110, 100], [104, 86, 110, 86], ...pile(50, 36)];

// ── Machine guidée (Smith) : la barre ne monte et ne descend que le long des rails ──
// Debout, barre sur les épaules (toujours à la même abscisse) ; en bas, les cuisses à l'horizontale.
const BX = 96;
const smith = (h: Pt, t: number): Pose => corps({ h, t, cD: [104, 108], cG: [101, 108], mD: surLeDos(h, t), sc: 1 });
const smithHaut = smith([99, 71], 4), smithBas = smith([88, 89], 22);
const DECOR_SMITH: Trait[] = [
  [BX, 6, BX, 109], [BX - 14, 6, BX + 14, 6], [BX - 32, 109, BX + 38, 109],                          // le rail, la poutre, le socle
  [BX - 8, 30, BX, 30], [BX - 8, 46, BX, 46], [BX - 8, 62, BX, 62], [BX - 8, 78, BX, 78],           // les crans des crochets de sécurité
];

// ── Reconnaissance des intitulés ──────────────────────────────────────────
const e = (re: RegExp, sauf?: RegExp) => si(re, sauf);
const jambeUne = /une jambe|1 jambe|unilat|single.?leg|1 leg|un pied|monopod|unipod|jambe seule|alternee?/;
const estPresse1 = (l: string) => /presse|leg ?press/.test(n(l)) && jambeUne.test(n(l)) && !/abdo|mollet|calf|developpe|epaule|etir/.test(n(l)) && !/halt|dumbbell|kettle|elasti|bande/.test(n(l));
const estMolletPresse = e(/(mollets?|calf|talons?).*presse|presse.*(mollets?|calf)|calf press|leg press calf/, /etir/);
const estHack = e(/\bhack\b/);
const estFessiers = e(/hip.?thrust (a la |en |sur )?machine|machine (a |de |pour )?(hip.?thrust|fessiers?|glutes?)|fessiers? (a la |en )?machine|glute (drive|machine|press)|glutes? machine|hip.?thrust.*(levier|ceinture)/);
const estKickback = e(/kick.?back|extension de hanche|coup de pied (arriere|de hanche)/, /triceps/) ;
const estKickPoulie = (l: string) => estKickback(l) && /poulie|cable|machine/.test(n(l)) && !/triceps/.test(n(l));
const estReleveGenou = (l: string) => e(/(releve|montee|elevation|flexion)s? (de |du |des )?(la )?(genou|genoux|hanche)|knee (drive|raise)|hip flexion/)(l) && /poulie|cable/.test(n(l));
const estAbducteurs = e(/abducteurs?|abduction (de hanche )?(a la |en |sur )?machine|machine (a )?abduction|hip abduction|machine abducteurs?/, /etir|couche|allonge|4 pattes|debout|quadrupedie/);
const estAdducteurs = e(/adducteurs?|adduction (de hanche )?(a la |en |sur )?machine|machine (a )?adduction|hip adduction/, /etir|couche|allonge|copenhag/);
const estCurlAssis = e(/(\blegs?\s*-?\s*curl|curl (des |aux )?ischio|ischio\w*|flexions? (de |des )?(jambes?|genoux))/, /allonge|couche|nordic|etir/);
const estCurlAssisReel = (l: string) => estCurlAssis(l) && /assis|seated/.test(n(l));
const estMolletAssis = e(/mollets? (assis|a la machine assis)|seated calf|calf.*seated|assis.*mollets?/, /etir/);
const estChest = e(/chest press|developpe (a la |sur )?machine|developpe (assis|guide|horizontal)|pectoraux? (a la )?machine|machine (a )?(pecto\w*|developpe|chest)|machine chest|pecs? (a la )?machine/, /couche|incline|decline|barre|smith|epaule|shoulder|militaire/);
const estPecDeck = e(/pec.?deck|butterfly|ecartes? (a la |sur la |en )?machine|machine (a )?ecartes?|ecartes? assis|reverse (pec|fly)/, /couche|halt|incline/);
const estEpaulesM = (l: string) => e(/(developpe|press) (des |d.)?(epaules?|shoulders?)|shoulder press|developpe militaire (a la |en )?machine/)(l) && /machine|assis|guide|seated|machine/.test(n(l));
const estLateralM = (l: string) => e(/elevations? laterales?|lateral raises?|laterales? (a la |en )?(machine|poulie)/, /jambe|mollet|gainage|planche/)(l) && /machine|poulie|cable/.test(n(l));
const estRowM = (l: string) => e(/rowing (assis|machine|poitrine|a la machine)|seated row machine|chest.?supported row|row machine|tirage (horizontal )?(a la |en )?machine|machine (a )?(rowing|tirage)/, /invers|barre|barbell|halt|bucheron|poulie|cable|rameur|ergo/)(l);
const estPullPoulie = (l: string) => e(/pull.?over|bras tendus? (a la )?poulie|straight.?arm/)(l) && /poulie|cable|machine|bras tendus|straight/.test(n(l));
const estCurlPoulie = (l: string) => e(/biceps|\bcurls?\b/, /leg|ischio|nordic|jambe|poignet|marteau|hammer/)(l) && /poulie|cable|machine|pupitre|larry/.test(n(l));
const estTriPoulie = (l: string) => e(/triceps|push.?down|pushdown/, /dips?\b|pompe|etir|nuque|barre au front|skull|french|kick/)(l) && /poulie|cable|pushdown|push.?down|corde/.test(n(l));
const estCrunchM = (l: string) => e(/crunch|abdos?|abdominaux/, /roue|gainage|planche|invers|velo|bicycle|croise|etir|halt/)(l) && /machine|poulie|cable/.test(n(l));
const estSmith = (l: string) => e(/smith|barre guidee/, /couche|bench|incline|developpe|rowing|\brow\b|thrust|mollet|calf|souleve|deadlift|fente|lunge|epaule|shoulder|militaire|front|devant|avant|roumain|hack/)(l)
  && (/squat|machine|^smith$|barre guidee/.test(n(l)) || n(l).trim() === "smith");

const monte: [number, number, number][] = [[0, 0, 400], [1, 1100, 250], [0, 900, 0]];
const poussee: [number, number, number][] = [[0, 0, 300], [1, 1000, 300], [0, 1100, 0]];

export const MACHINES: Mouvement[] = [
  { id: "hack-squat", nom: "Hack squat", reconnait: estHack, poses: [hackHaut, hackBas], decor: DECOR_HACK, sequence: monte },
  {
    id: "presse-une-jambe", nom: "Presse à une jambe", reconnait: estPresse1,
    poses: [presse1Haut, presse1Bas], decor: MACHINE_PRESSE, travail: "jambeD",
    sequence: [[0, 0, 300], [1, 1100, 200], [0, 900, 0]],
  },
  {
    id: "mollets-presse", nom: "Mollets à la presse", reconnait: estMolletPresse,
    poses: [molletPresseBas, molletPresseHaut], decor: MACHINE_PRESSE, travail: "jambeD",
    sequence: [[0, 0, 300], [1, 600, 500], [0, 800, 0]],
  },
  {
    id: "mollets-assis", nom: "Mollets assis à la machine", reconnait: estMolletAssis,
    poses: [molletsAssisBas, molletsAssisHaut], decor: DECOR_MOLLETS_ASSIS, travail: "jambeD",
    sequence: [[0, 0, 300], [1, 700, 500], [0, 1000, 0]],
  },
  {
    id: "machine-fessiers", nom: "Machine à fessiers (hip thrust)", reconnait: estFessiers,
    poses: [fessiersBas, fessiersHaut], decor: DECOR_FESSIERS,
    sequence: [[0, 0, 300], [1, 800, 600], [0, 1000, 0]],
  },
  {
    id: "kick-back-poulie", nom: "Kick-back fessiers à la poulie", reconnait: estKickPoulie,
    poses: [kickAvant, kickArriere], charge: "elastique", ancre: [160, 104], attache: "cheville", decor: DECOR_KICK, travail: "jambeD",
    sequence: [[0, 0, 300], [1, 800, 500], [0, 1000, 0]],
  },
  {
    id: "releve-genou-poulie", nom: "Relevé de genou à la poulie", reconnait: estReleveGenou,
    poses: [genouBas, genouHaut], charge: "elastique", ancre: [62, 104], attache: "cheville", decor: DECOR_GENOU, travail: "jambeD",
    sequence: [[0, 0, 300], [1, 700, 500], [0, 900, 0]],
  },
  {
    id: "abducteurs-machine", nom: "Abducteurs à la machine", reconnait: estAbducteurs, face: true,
    poses: [abdFerme, abdOuvert], decor: DECOR_ABD,
    sequence: [[0, 0, 300], [1, 900, 400], [0, 1100, 0]],
  },
  {
    id: "adducteurs-machine", nom: "Adducteurs à la machine", reconnait: estAdducteurs, face: true,
    poses: [abdOuvert, abdFerme], decor: DECOR_ADD,
    sequence: [[0, 0, 300], [1, 900, 400], [0, 1100, 0]],
  },
  {
    id: "leg-curl-assis", nom: "Leg curl assis", reconnait: estCurlAssisReel,
    poses: [extensionHaut, extensionBas], decor: DECOR_CURL_ASSIS, travail: "jambeD",
    sequence: [[0, 0, 300], [1, 800, 300], [0, 1300, 0]],
  },
  { id: "chest-press", nom: "Chest press (développé machine)", reconnait: estChest, poses: [chestPressDebut, chestPressFin], decor: DECOR_CHEST, travail: "brasD", sequence: poussee },
  {
    id: "pec-deck", nom: "Pec deck (butterfly)", reconnait: estPecDeck, face: true,
    poses: [pecOuvert, pecFerme], decor: DECOR_PEC, sequence: [[0, 0, 300], [1, 900, 400], [0, 1100, 0]],
  },
  { id: "developpe-epaules-machine", nom: "Développé épaules à la machine", reconnait: estEpaulesM, poses: [epauleDebut, epauleFin], decor: DECOR_EPAULES, travail: "brasD", sequence: poussee },
  {
    id: "elevations-laterales-machine", nom: "Élévations latérales à la machine", reconnait: estLateralM, face: true,
    poses: [lateralBas, lateralHaut], decor: DECOR_LATERAL, sequence: [[0, 0, 300], [1, 900, 400], [0, 1200, 0]],
  },
  {
    id: "rowing-assis-machine", nom: "Rowing assis à la machine", reconnait: estRowM,
    poses: [rowTendu, rowTire], decor: DECOR_ROW, travail: "brasD", sequence: [[0, 0, 300], [1, 900, 400], [0, 1100, 0]],
  },
  {
    id: "pull-over-poulie", nom: "Pull-over à la poulie", reconnait: estPullPoulie,
    poses: [pullHaut, pullBas], charge: "elastique", ancre: POULIE_PULL, decor: DECOR_PULL, travail: "brasD", sequence: poussee,
  },
  {
    id: "curl-biceps-poulie", nom: "Curl biceps à la poulie", reconnait: estCurlPoulie,
    poses: [curlBas, curlHaut], charge: "elastique", ancre: POULIE_BASSE_CURL, decor: DECOR_CURL, travail: "brasD", sequence: poussee,
  },
  {
    id: "triceps-poulie", nom: "Triceps à la poulie", reconnait: estTriPoulie,
    poses: [triHaut, triBas], charge: "elastique", ancre: POULIE_HAUTE_TRI, decor: DECOR_TRI, travail: "brasD", sequence: poussee,
  },
  {
    id: "crunch-machine", nom: "Crunch à la machine", reconnait: estCrunchM,
    poses: [crunchHaut, crunchBas], decor: DECOR_CRUNCH, sequence: [[0, 0, 300], [1, 900, 400], [0, 1100, 0]],
  },
  { id: "smith-squat", nom: "Squat à la Smith machine", reconnait: estSmith, poses: [smithHaut, smithBas], charge: "barre", decor: DECOR_SMITH, sequence: monte },
];
