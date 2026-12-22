// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements/haut.ts — garder les deux identiques.
import { type Mouvement, type Pose, type Pt, sansAccent } from "./base";

// ─────────────────────────────────────────────────────────────────────────
// Haut du corps : pompes (classiques, genoux, explosives, diamant), dips sur
// chaise, tirage élastique. Vue de profil, tête à gauche.
// ─────────────────────────────────────────────────────────────────────────

// Un point à une fraction t du segment a → b.
const sur = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// Le coude entre l'épaule et la main (bras de 26 + avant-bras de 25), placé du
// côté voulu : sens = +1 → vers l'arrière (vers les pieds) pour un bras qui descend,
// -1 → à gauche. Si le bras est trop tendu, le coude se met au milieu.
const coude = (epaule: Pt, main: Pt, sens: 1 | -1, bras = 26, avant = 25): Pt => {
  const dx = main[0] - epaule[0], dy = main[1] - epaule[1], d = Math.hypot(dx, dy);
  if (d >= bras + avant - 0.5) return sur(epaule, main, bras / (bras + avant));
  const a = (bras * bras - avant * avant + d * d) / (2 * d), h = Math.sqrt(bras * bras - a * a);
  const ux = dx / d, uy = dy / d;
  // sens = +1 : coude vers la droite quand on descend (épaule en haut, main en bas) ;
  // sur un trajet horizontal vers la droite, +1 place le point au-dessus.
  return [epaule[0] + a * ux + sens * h * uy, epaule[1] + a * uy - sens * h * ux];
};
const r = (p: Pt): Pt => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
const arrondi = (p: Pose): Pose => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, r(v as Pt)])) as Pose;

// ── Pompe : le corps en planche, d'une seule pièce, de l'épaule à la cheville.
// `appui` = le point qui ne bouge pas au sol (cheville sur la pointe des pieds,
// ou genou pour la pompe sur les genoux). Les mains restent sous les épaules,
// les coudes plient vers l'arrière, le long du corps.
const L_TRONC = 58, L_CUISSE = 36, L_TIBIA = 36;
function planche(epaule: Pt, main: Pt, surGenoux = false, mainsSerrees = false, coudeImpose?: Pt): Pose {
  // Le côté éloigné est à peine décalé (haut et à droite), comme ailleurs.
  const loin = ([x, y]: Pt): Pt => [x + 3, y - 2];
  let hanche: Pt, genou: Pt, cheville: Pt, pied: Pt;
  if (surGenoux) {
    genou = [136, 106];
    const d = Math.hypot(genou[0] - epaule[0], genou[1] - epaule[1]);
    hanche = sur(epaule, genou, L_TRONC / d);
    cheville = [166, 90]; pied = [174, 86];   // pieds croisés en l'air derrière
  } else {
    cheville = [174, 102]; pied = [180, 110];  // sur la pointe des pieds
    hanche = sur(epaule, cheville, L_TRONC / (L_TRONC + L_CUISSE + L_TIBIA));
    genou = sur(epaule, cheville, (L_TRONC + L_CUISSE) / (L_TRONC + L_CUISSE + L_TIBIA));
  }
  // La tête dans le prolongement du dos, 14 devant l'épaule.
  const dx = hanche[0] - epaule[0], dy = hanche[1] - epaule[1], n = Math.hypot(dx, dy);
  const tete: Pt = [epaule[0] - (dx / n) * 14, epaule[1] - (dy / n) * 14 - 1];
  // Coudes : vers l'arrière (vers les pieds) ; mains serrées → coudes collés au buste.
  // En bas de pompe, le coude est donné à la main (remonté vers l'arrière, au-dessus
  // du sol) : le bras part un peu de côté, donc il paraît raccourci de profil.
  const cD = coudeImpose ?? coude(epaule, main, 1, mainsSerrees ? 24 : 26, mainsSerrees ? 24 : 25);
  const mainG = loin(main); mainG[1] = main[1];     // la main éloignée reste posée à la même hauteur
  const cG = coudeImpose ? loin(coudeImpose) : coude(loin(epaule), mainG, 1, mainsSerrees ? 24 : 26, mainsSerrees ? 24 : 25);
  const loinPied = (p: Pt): Pt => (surGenoux ? loin(p) : [p[0] + 3, Math.min(p[1] - 2, 110)]);
  return arrondi({
    tete, epaule, hanche,
    coudeD: cD, mainD: main, genouD: genou, chevilleD: cheville, piedD: pied,
    coudeG: cG, mainG, genouG: surGenoux ? [genou[0] + 3, genou[1]] : loin(genou), chevilleG: loinPied(cheville), piedG: surGenoux ? loin(pied) : [pied[0] + 3, 110],
  });
}

// Pompe classique : haut (bras tendus, mains à l'aplomb des épaules) / bas (poitrine près du sol).
const pompeHaut = planche([48, 58], [48, 109]);
const pompeBas = planche([52, 91], [48, 109], false, false, [64, 84]);
// Explosive : tout le corps décolle, les mains quittent le sol (bras tendus, en l'air).
const pompeVol: Pose = (() => {
  const p = planche([46, 48], [46, 99]);
  return { ...p, chevilleD: pompeHaut.chevilleD, piedD: pompeHaut.piedD, chevilleG: pompeHaut.chevilleG, piedG: pompeHaut.piedG,
    genouD: sur(p.hanche, pompeHaut.chevilleD, 0.5), genouG: sur(p.hanche, pompeHaut.chevilleG, 0.5) };
})();
// Sur les genoux : appui aux genoux, pieds relevés derrière.
const genouxHaut = planche([50, 58], [50, 109], true);
const genouxBas = planche([54, 92], [50, 109], true, false, [66, 85]);
// Diamant : mains rapprochées sous la poitrine (plus en arrière que les épaules), coudes serrés.
const diamantHaut = planche([48, 60], [60, 109], false, true);
const diamantBas = planche([52, 91], [62, 109], false, true, [72, 87]);

// ── Dips sur chaise : dos à la chaise, mains derrière sur le rebord (y ≈ 82),
// jambes allongées devant, talons au sol. Le bassin descend en pliant les
// coudes vers l'arrière, puis remonte en poussant sur les bras.
const DIPS_MAIN: Pt = [56, 82];
const dips = (hancheY: number, epauleY: number): Pose => {
  const epaule: Pt = [68, epauleY], hanche: Pt = [72, hancheY];
  const chevD: Pt = [142, 105], chevG: Pt = [146, 103];
  const genouD = coude(hanche, chevD, 1, 36, 36), genouG = coude([hanche[0] + 2, hanche[1] - 1], chevG, 1, 36, 36);
  return arrondi({
    tete: [66, epauleY - 13], epaule, hanche,
    // Coudes pliés vers l'arrière (derrière le dos).
    coudeD: coude(epaule, DIPS_MAIN, -1), mainD: DIPS_MAIN,
    coudeG: coude([epaule[0] + 3, epaule[1] - 2], [DIPS_MAIN[0] + 3, DIPS_MAIN[1] - 1], -1), mainG: [DIPS_MAIN[0] + 3, DIPS_MAIN[1] - 1],
    genouD, chevilleD: chevD, piedD: [147, 97],
    genouG, chevilleG: chevG, piedG: [151, 95],
  });
};
const dipsHaut = dips(84, 30);
const dipsBas = dips(103, 50);

// ── Tirage élastique (rowing assis) : assis jambes tendues, l'élastique
// autour des pieds ; bras tendus vers les pieds, puis coudes tirés vers
// l'arrière le long du corps, buste droit.
const assis = (mainD: Pt, coudeD: Pt, epaule: Pt, tete: Pt): Pose => ({
  tete, epaule, hanche: [80, 103],
  coudeD, mainD, genouD: [116, 106], chevilleD: [152, 106], piedD: [157, 98],
  coudeG: [coudeD[0] + 3, coudeD[1] - 2], mainG: [mainD[0] + 3, mainD[1] - 2], genouG: [119, 104], chevilleG: [155, 104], piedG: [160, 96],
});
const tirageTendu = assis([128, 72], [106, 60], [86, 47], [92, 35]);     // léger penché vers l'avant, bras tendus
const tirageTire = assis([90, 72], [62, 64], [78, 46], [80, 32]);        // buste droit, coudes derrière

const s = sansAccent;
export const HAUT: Mouvement[] = [
  {
    id: "pompes-diamant", nom: "Pompes diamant",
    reconnait: (l) => /diamant/.test(s(l)),
    poses: [diamantHaut, diamantBas],
    sequence: [[0, 0, 300], [1, 900, 150], [0, 800, 0]],
    travail: "brasD",
  },
  {
    id: "pompes-genoux", nom: "Pompes sur les genoux",
    reconnait: (l) => /\bpompes?\b/.test(s(l)) && /genou/.test(s(l)),
    poses: [genouxHaut, genouxBas],
    sequence: [[0, 0, 300], [1, 800, 150], [0, 800, 0]],
  },
  {
    id: "pompes-explosives", nom: "Pompes explosives",
    reconnait: (l) => /\bpompes?\b/.test(s(l)) && /(explosi|claque|pliom|plyo)/.test(s(l)),
    poses: [pompeHaut, pompeBas, pompeVol],
    // Descente contrôlée, poussée sèche : les mains décollent, puis réception.
    sequence: [[0, 0, 200], [1, 700, 120], [2, 260, 90], [0, 200, 0]],
  },
  {
    id: "pompes", nom: "Pompes",
    reconnait: (l) => /\bpompes?\b/.test(s(l)),
    poses: [pompeHaut, pompeBas],
    sequence: [[0, 0, 300], [1, 800, 150], [0, 800, 0]],
  },
  {
    id: "dips-chaise", nom: "Dips sur chaise",
    reconnait: (l) => /\bdips?\b/.test(s(l)),
    poses: [dipsHaut, dipsBas],
    sequence: [[0, 0, 300], [1, 900, 150], [0, 800, 0]],
    travail: "brasD",
  },
  {
    id: "tirage-elastique", nom: "Tirage élastique",
    reconnait: (l) => /tirage/.test(s(l)) && /(bande|elasti)/.test(s(l)),
    poses: [tirageTendu, tirageTire],
    sequence: [[0, 0, 300], [1, 700, 400], [0, 900, 0]],
    travail: "brasD",
  },
];
