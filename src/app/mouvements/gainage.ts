// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements/gainage.ts — garder les deux identiques.
import { type Mouvement, type Pose, type Pt, sansAccent, cote } from "./base";

// ─────────────────────────────────────────────────────────────────────────
// Famille gainage et abdos. Les positions sont construites à partir d'angles
// et des longueurs de segments (outils ci-dessous), pour que les proportions
// restent justes d'une pose à l'autre.
// Angles en degrés : 0 = vers la droite, 90 = vers le bas, −90 = vers le haut,
// 180 = vers la gauche (côté tête).
// ─────────────────────────────────────────────────────────────────────────

// Longueurs des segments (repère 200 × 120).
const TETE = 14, TRONC = 58, CUISSE = 36, TIBIA = 36, PIED = 10, BRAS = 26, AVB = 25;
const RAD = Math.PI / 180;
const arr = (n: number) => Math.round(n * 10) / 10;

// Le point à distance l de p dans la direction deg.
const va = (p: Pt, deg: number, l: number): Pt => [arr(p[0] + l * Math.cos(deg * RAD)), arr(p[1] + l * Math.sin(deg * RAD))];
// L'articulation du milieu (coude, genou) entre a et b, pour des segments l1 et
// l2 ; sens = 1 ou −1 choisit de quel côté de la droite a→b se fait la pliure.
const milieu = (a: Pt, b: Pt, l1: number, l2: number, sens: 1 | -1): Pt => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1);
  const le = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - le * le, 0));
  return [arr(a[0] + ux * le - sens * uy * h), arr(a[1] + uy * le + sens * ux * h)];
};
// Décalage du côté éloigné (pâle), pour qu'il se devine derrière le côté proche.
const loin = (p: Pt, d: Pt = [4, -1]): Pt => [arr(p[0] + d[0]), arr(p[1] + d[1])];
// Jambe tendue depuis la hanche : genou, cheville, pied.
const jambe = (h: Pt, ang: number, angPied: number) => {
  const g = va(h, ang, CUISSE), c = va(g, ang, TIBIA);
  return { g, c, p: va(c, angPied, PIED) };
};
// Bras tendu depuis l'épaule : coude, main.
const bras = (e: Pt, ang: number) => {
  const c = va(e, ang, BRAS);
  return { c, m: va(c, ang, AVB) };
};
// Miroir horizontal (vue de face : gauche ↔ droite de l'écran).
const miroirX = (p: Pose): Pose =>
  Object.fromEntries(Object.entries(p).map(([k, [x, y]]) => [k, [arr(200 - x), y]])) as Pose;

// ── Planches (vues de profil) ─────────────────────────────────────────────
// Le corps en ligne de l'épaule à la cheville, sur la pointe des pieds.
// avantBras : coudes sous les épaules, avant-bras au sol ; sinon bras tendus,
// mains sous les épaules. souffle : le bassin monte d'autant (respiration).
const ORTEILS = 62;   // direction cheville → pointe du pied, orteils au sol
const planche = (avantBras: boolean, souffle = 0, x = 42): Pose => {
  const e: Pt = avantBras ? [x, 80] : [x, 56];
  const chevY = 108.5 - PIED * Math.sin(ORTEILS * RAD);
  const th = Math.asin((chevY - e[1]) / (TRONC + CUISSE + TIBIA)) / RAD;
  const h0 = va(e, th, TRONC), h: Pt = [h0[0], arr(h0[1] - souffle)];
  const j = jambe(h0, th, ORTEILS);
  const g: Pt = [j.g[0], arr(j.g[1] - souffle / 2)];
  const cD: Pt = avantBras ? [x, 106] : [x, 81.5], mD: Pt = avantBras ? [x - AVB, 106] : [x - 1, 107];
  return {
    tete: va(e, 180 + th - 4, TETE), epaule: e, hanche: h,
    coudeD: cD, mainD: mD, genouD: g, chevilleD: j.c, piedD: j.p,
    coudeG: loin(cD, [4, 0]), mainG: loin(mD, [4, 0]), genouG: loin(g), chevilleG: loin(j.c), piedG: loin(j.p, [4, 0]),
  };
};
const plancheAB = planche(true);
const plancheTendus = planche(false);
// Angle du corps en planche (hanche → cheville), pour lever une jambe.
const angCorps = (p: Pose) => Math.atan2(p.chevilleD[1] - p.hanche[1], p.chevilleD[0] - p.hanche[0]) / RAD;

// Planche, une jambe levée dans le prolongement du corps (~15° au-dessus).
const plancheJambeLevee = (c: "G" | "D"): Pose => {
  const b = plancheAB, a = angCorps(b) - 16;
  const j = jambe(b.hanche, a, a + 60);
  return c === "D"
    ? { ...b, genouD: j.g, chevilleD: j.c, piedD: j.p }
    : { ...b, genouG: loin(j.g, [3, -1]), chevilleG: loin(j.c, [3, -1]), piedG: loin(j.p, [3, -1]) };
};

// Toucher d'épaule : une main quitte le sol et vient sur l'épaule opposée
// (coude plié vers l'avant), l'autre bras tient le corps.
const tapeEpaule = (c: "G" | "D"): Pose => {
  const b = plancheTendus, e = b.epaule;
  const coude = va(e, 122, BRAS), main: Pt = [e[0] + 2, e[1] + 5];
  return c === "D" ? { ...b, coudeD: coude, mainD: main } : { ...b, coudeG: loin(coude, [3, 0]), mainG: loin(main, [3, 0]) };
};

// Écart sauté : les pieds décollent (bassin un peu plus haut), puis retombent.
const plancheEnLAir = (() => {
  const b = plancheTendus, h: Pt = [b.hanche[0], b.hanche[1] - 3], a = angCorps(b) - 6;
  const j = jambe(h, a, a + 50);
  return { ...b, hanche: h, genouD: j.g, chevilleD: j.c, piedD: j.p, genouG: loin(j.g, [2, -3]), chevilleG: loin(j.c, [2, -6]), piedG: loin(j.p, [2, -6]) };
})();
// Pieds écartés : vus de profil, la jambe éloignée se décale un peu.
const plancheEcart: Pose = { ...plancheTendus, genouG: loin(plancheTendus.genouD, [2, -3]), chevilleG: loin(plancheTendus.chevilleD, [1, -5]), piedG: loin(plancheTendus.piedD, [1, -5]) };

// Mountain climber : un genou ramené sous la poitrine, pied qui frôle le sol.
const grimpeur = (c: "G" | "D"): Pose => {
  const b = plancheTendus, h: Pt = [b.hanche[0], b.hanche[1] - 3];
  const g = va(h, 148, CUISSE), ch = va(g, 22, TIBIA), p = va(ch, 55, 8);
  const tendue = jambe(h, angCorps(b), ORTEILS);
  const base = { ...b, hanche: h };
  return c === "D"
    ? { ...base, genouD: g, chevilleD: ch, piedD: p, genouG: loin(tendue.g), chevilleG: loin(tendue.c), piedG: loin(tendue.p, [4, 0]) }
    : { ...base, genouD: tendue.g, chevilleD: tendue.c, piedD: tendue.p, genouG: loin(g, [3, -1]), chevilleG: loin(ch, [3, -1]), piedG: loin(p, [3, -1]) };
};

// ── Gainage latéral (vu de face) ──────────────────────────────────────────
// Appui sur l'avant-bras droit (à gauche de l'écran, tête à gauche), les pieds
// empilés ; le corps en diagonale, le bras du dessus tendu vers le ciel.
// Côté D = côté de l'appui (dessous), côté G = dessus.
const lateral = (bassin = 0): Pose => {
  const e: Pt = [40, 80];
  const th = Math.asin((102 - e[1]) / (TRONC + CUISSE + TIBIA)) / RAD;
  const ch = va(e, th, TRONC + CUISSE + TIBIA);
  const h0 = va(e, th, TRONC), h: Pt = [arr(h0[0] - bassin * 0.15), arr(h0[1] + bassin)];
  // Jambes tendues de la hanche aux pieds (qui ne bougent pas).
  const gD: Pt = [arr((h[0] + ch[0]) / 2), arr((h[1] + ch[1]) / 2)];
  const pD = va(ch, 70, 7);
  return {
    tete: va(e, 180 + th - 6, TETE), epaule: e, hanche: h,
    coudeD: [40, 106], mainD: [60, 107], genouD: gD, chevilleD: ch, piedD: pD,
    coudeG: [42, 54], mainG: [44, 29], genouG: loin(gD, [1, -7]), chevilleG: loin(ch, [0, -8]), piedG: loin(pD, [0, -8]),
  };
};
const latHaut = lateral(0), latBas = lateral(13), latSouffle = lateral(1.5);

// ── Sur le dos (vus de profil) ────────────────────────────────────────────
const DOS_E: Pt = [52, 104], DOS_H: Pt = [110, 104];
const teteDos: Pt = va(DOS_E, 192, TETE);
// Bras le long du corps, au sol.
const brasSol = (e: Pt) => { const c = va(e, 4, BRAS); return { c, m: va(c, 2, AVB) }; };
// Jambe tendue sur le dos : pied flexe, perpendiculaire à la jambe.
const jambeDos = (h: Pt, ang: number) => jambe(h, ang, ang - 90);
// Table (dead bug, crunch inversé) : cuisse verticale, tibia à l'horizontale.
const table = (h: Pt, angCuisse = -90) => {
  const g = va(h, angCuisse, CUISSE), c = va(g, angCuisse + 90, TIBIA);
  return { g, c, p: va(c, angCuisse, 8) };
};
const couche = (): Pose => {
  const b = brasSol(DOS_E), j = jambeDos(DOS_H, 0);
  return {
    tete: teteDos, epaule: DOS_E, hanche: DOS_H,
    coudeD: b.c, mainD: b.m, genouD: j.g, chevilleD: j.c, piedD: j.p,
    coudeG: loin(b.c), mainG: loin(b.m), genouG: loin(j.g), chevilleG: loin(j.c), piedG: loin(j.p),
  };
};

// Dead bug : bras vers le ciel, genoux à 90° ; un bras part derrière la tête
// et la jambe opposée s'allonge au ras du sol.
const deadBug = (allonge: "aucun" | "brasD-jambeG" | "brasG-jambeD"): Pose => {
  const bh = bras(DOS_E, -90), bl = bras(DOS_E, 212);
  const t = table(DOS_H), jl = jambeDos(DOS_H, -16);
  const p: Pose = {
    ...couche(),
    coudeD: bh.c, mainD: bh.m, coudeG: loin(bh.c, [4, 0]), mainG: loin(bh.m, [4, 0]),
    genouD: t.g, chevilleD: t.c, piedD: t.p, genouG: loin(t.g), chevilleG: loin(t.c), piedG: loin(t.p),
  };
  if (allonge === "brasD-jambeG") return { ...p, coudeD: bl.c, mainD: bl.m, genouG: loin(jl.g), chevilleG: loin(jl.c), piedG: loin(jl.p) };
  if (allonge === "brasG-jambeD") return { ...p, coudeG: loin(bl.c), mainG: loin(bl.m), genouD: jl.g, chevilleD: jl.c, piedD: jl.p };
  return p;
};

// Hollow hold : bas du dos plaqué, épaules et jambes décollées, bras tendus
// derrière la tête (les biceps aux oreilles). souffle : petite respiration.
const hollow = (souffle = 0): Pose => {
  const h: Pt = [112, 104], e = va(h, 195 - souffle, TRONC);
  const b = bras(e, 222 - souffle), j = jambe(h, -21 - souffle, -21 - souffle);
  return {
    tete: va(e, 194 - souffle, TETE), epaule: e, hanche: h,
    coudeD: b.c, mainD: b.m, genouD: j.g, chevilleD: j.c, piedD: j.p,
    coudeG: loin(b.c, [3, 1]), mainG: loin(b.m, [3, 1]), genouG: loin(j.g, [3, -2]), chevilleG: loin(j.c, [3, -2]), piedG: loin(j.p, [3, -2]),
  };
};

// Genoux pliés, pieds à plat (crunch, touche-talons).
const CRUNCH_H: Pt = [108, 104], CRUNCH_CH: Pt = [150, 102];
const piedsAPlat = () => {
  const g = milieu(CRUNCH_H, CRUNCH_CH, CUISSE, TIBIA, -1), p = va(CRUNCH_CH, 25, PIED);
  return { genouD: g, chevilleD: CRUNCH_CH, piedD: p, genouG: loin(g), chevilleG: loin(CRUNCH_CH, [4, 0]), piedG: loin(p, [4, 0]) };
};
// Buste enroulé : l'épaule monte de `ang` degrés, le menton rentre.
const buste = (ang: number) => {
  const e = ang === 0 ? DOS_E : va(CRUNCH_H, 180 + ang, TRONC);
  const tete = ang === 0 ? teteDos : va(e, 180 + ang + 16, TETE);
  return { e, tete };
};
const crunch = (haut: boolean): Pose => {
  const { e, tete } = buste(haut ? 26 : 0);
  const b = haut ? bras(e, -4) : brasSol(e);
  return {
    tete, epaule: e, hanche: CRUNCH_H, ...piedsAPlat(),
    coudeD: b.c, mainD: b.m, coudeG: loin(b.c, [3, -2]), mainG: loin(b.m, [3, -2]),
  };
};

// Crunch croisé : mains derrière la tête, un genou ramené vers le coude
// opposé pendant que l'autre jambe s'allonge.
const crunchCroise = (c: "G" | "D"): Pose => {
  const { e, tete } = buste(24);
  // Mains derrière la tête, coudes ouverts vers l'avant.
  const coude = va(e, -78, BRAS), mainTete = va(coude, 135, AVB);
  const gP = va(CRUNCH_H, -118, CUISSE), cP = va(gP, 8, TIBIA), pP = va(cP, -82, 8);
  const jl = jambeDos(CRUNCH_H, -14);
  const pli = { g: gP, c: cP, p: pP };
  const [jd, jg] = c === "D" ? [pli, jl] : [jl, pli];
  // Le coude opposé au genou ramené avance vers lui.
  const coudeAvance = va(e, -64, BRAS);
  return {
    tete, epaule: e, hanche: CRUNCH_H,
    coudeD: c === "G" ? coudeAvance : coude, mainD: mainTete,
    coudeG: loin(c === "D" ? coudeAvance : coude, [3, 0]), mainG: loin(mainTete, [3, 0]),
    genouD: jd.g, chevilleD: jd.c, piedD: jd.p, genouG: loin(jg.g, [3, -1]), chevilleG: loin(jg.c, [3, -1]), piedG: loin(jg.p, [3, -1]),
  };
};

// Crunch inversé : de la table, les genoux reviennent vers la poitrine et le
// bassin décolle ; les épaules et les bras restent au sol.
const crunchInverse = (haut: boolean): Pose => {
  const base = couche();
  const h: Pt = haut ? [108.9, 93] : DOS_H;
  const t = table(h, haut ? -128 : -90);
  return { ...base, hanche: h, genouD: t.g, chevilleD: t.c, piedD: t.p, genouG: loin(t.g), chevilleG: loin(t.c), piedG: loin(t.p) };
};

// Jambes tendues, levées d'un angle (0 = au sol, 90 = vers le ciel).
const jambesLevees = (angD: number, angG: number, h: Pt = [106, 104]): Pose => {
  const d = jambeDos(h, -angD), g = jambeDos(h, -angG);
  return { ...couche(), hanche: h, genouD: d.g, chevilleD: d.c, piedD: d.p, genouG: loin(g.g, [3, -1]), chevilleG: loin(g.c, [3, -1]), piedG: loin(g.p, [3, -1]) };
};

// Touche-talons : tête et épaules décollées, genoux pliés ; une main glisse
// vers le talon pendant que l'autre revient.
const toucheTalon = (c: "G" | "D"): Pose => {
  const { e, tete } = buste(30);
  const loinM = bras(e, 12), cc = va(e, 42, BRAS), court = { c: cc, m: va(cc, -12, AVB) };
  const [bd, bg] = c === "D" ? [loinM, court] : [court, loinM];
  return {
    tete, epaule: e, hanche: CRUNCH_H, ...piedsAPlat(),
    coudeD: bd.c, mainD: bd.m, coudeG: loin(bg.c, [3, -2]), mainG: loin(bg.m, [3, -2]),
  };
};

// ── Superman (sur le ventre, tête à gauche) ───────────────────────────────
const superman = (haut: boolean): Pose => {
  const h: Pt = [116, 105];
  const e = haut ? va(h, 197, TRONC) : va(h, 180, TRONC);
  const b = haut ? bras(e, 198) : bras(e, 181);
  const j = haut ? jambe(h, -12, 70) : jambe(h, -3, 84);
  return {
    tete: va(e, haut ? 200 : 196, TETE), epaule: e, hanche: h,
    coudeD: b.c, mainD: b.m, genouD: j.g, chevilleD: j.c, piedD: j.p,
    coudeG: loin(b.c, [3, -1]), mainG: loin(b.m, [3, -1]), genouG: loin(j.g, [3, -1]), chevilleG: loin(j.c, [3, -1]), piedG: loin(j.p, [3, -1]),
  };
};

const yAuSol = (): Pose => {
  const b = superman(false), h = superman(true);
  return { ...h, genouD: b.genouD, chevilleD: b.chevilleD, piedD: b.piedD, genouG: b.genouG, chevilleG: b.chevilleG, piedG: b.piedG };
};

// ── Vus de face ───────────────────────────────────────────────────────────
// Russian twist (de profil) : assis en V, buste penché en arrière, genoux
// pliés et pieds décollés ; les mains jointes passent d'un côté du bassin
// (devant la hanche, côté proche) à l'autre (derrière, côté éloigné).
// c : "D" côté proche, "G" côté éloigné, null au centre.
const russian = (c: "G" | "D" | null): Pose => {
  const h: Pt = [100, 103];
  const e = va(h, c === null ? -132 : -134, TRONC);
  const g = va(h, -42, CUISSE), ch = va(g, 14, TIBIA), p = va(ch, 35, 9);
  const main: Pt = c === "D" ? [80, 106] : c === "G" ? [97, 96] : [104, 72];
  const cD = milieu(e, main, BRAS, AVB, c === "G" ? 1 : -1);
  return {
    tete: va(e, c === null ? -126 : -124, TETE), epaule: e, hanche: h,
    coudeD: cD, mainD: main, coudeG: loin(cD, [3, -2]), mainG: loin(main, [3, -1]),
    genouD: g, chevilleD: ch, piedD: p, genouG: loin(g), chevilleG: loin(ch), piedG: loin(p),
  };
};

// Essuie-glace : sur le dos, vu depuis les pieds ; bras en croix au sol,
// jambes tendues vers le ciel qui basculent ensemble d'un côté puis de l'autre.
const essuieGlace = (inclinaison: number): Pose => {
  const h: Pt = [100, 104], a = -90 + inclinaison;
  const d = jambe(h, a, a), g = jambe(h, a, a);
  const off: Pt = [arr(6 * Math.cos((a + 90) * RAD)), arr(6 * Math.sin((a + 90) * RAD))];
  return {
    tete: [100, 82], epaule: [100, 92], hanche: h,
    coudeD: [74.2, 94], mainD: [49.3, 97], coudeG: [125.8, 94], mainG: [150.7, 97],
    genouD: loin(d.g, [-off[0] / 2, -off[1] / 2]), chevilleD: loin(d.c, [-off[0] / 2, -off[1] / 2]), piedD: va(loin(d.c, [-off[0] / 2, -off[1] / 2]), a, 6),
    genouG: loin(g.g, [off[0] / 2, off[1] / 2]), chevilleG: loin(g.c, [off[0] / 2, off[1] / 2]), piedG: va(loin(g.c, [off[0] / 2, off[1] / 2]), a, 6),
  };
};

// ── La reconnaissance des intitulés ───────────────────────────────────────
const s = sansAccent;
// Le côté, y compris abrégé (« PLANCHE LAT G »).
const coteDe = (l: string): "G" | "D" | null => cote(l) ?? (/\bg\b/.test(s(l)) ? "G" : /\bd\b/.test(s(l)) ? "D" : null);
const pasInverse = (l: string) => !/invers|\bpont\b/.test(s(l));
// « LATÉRAL GAUCHE » tout court (05/11/2026) : c'est le gainage latéral.
const estLateral = (l: string) => /(gainage|planche) (lat|(sur le )?cote)|side plank|^(\d+ )?laterale?s? (gauche|droite?)\b/.test(s(l).trim());
const estPlanche = (l: string) => /planche|plank|gainage (ventral|avant|face|sur les coudes)|^gainage$/.test(s(l).trim()) && pasInverse(l) && !estLateral(l);
const estDeadBug = (l: string) => /dead ?bug/.test(s(l));
const estReleve = (l: string) =>
  (/(releve|levee|elevation)s? (de |des )?(la |les )?jambes?|jambes? vers le ciel|leg raise/.test(s(l)))
  && !/debout|lateral|arriere|genou|quadrupedie|4 pattes|quatre pattes|essuie/.test(s(l));

const DEAD_BUG_SEQ: [number, number, number][] = [[0, 0, 300], [1, 900, 500], [0, 900, 300]];
const LATERAL_BASSIN_SEQ: [number, number, number][] = [[0, 0, 300], [1, 900, 200], [0, 900, 0]];
const LEVEE_SEQ: [number, number, number][] = [[0, 0, 300], [1, 1100, 300], [0, 1100, 0]];

export const GAINAGE: Mouvement[] = [
  // Gainage latéral, avec montée-descente du bassin (avant le latéral simple).
  {
    id: "gainage-lateral-bassin-gauche", nom: "Gainage latéral gauche, montée de bassin", face: true,
    reconnait: (l) => estLateral(l) && /bassin|hanche/.test(s(l)) && coteDe(l) === "G",
    poses: [miroirX(latHaut), miroirX(latBas)], sequence: LATERAL_BASSIN_SEQ,
  },
  {
    id: "gainage-lateral-bassin-droite", nom: "Gainage latéral droit, montée de bassin", face: true,
    reconnait: (l) => estLateral(l) && /bassin|hanche/.test(s(l)),
    poses: [latHaut, latBas], sequence: LATERAL_BASSIN_SEQ,
  },
  {
    id: "gainage-lateral-gauche", nom: "Gainage latéral gauche", face: true,
    reconnait: (l) => estLateral(l) && coteDe(l) === "G",
    poses: [miroirX(latHaut), miroirX(latSouffle)], sequence: [[0, 0, 400], [1, 1200, 400], [0, 1200, 0]],
  },
  {
    id: "gainage-lateral-droite", nom: "Gainage latéral droit", face: true,
    reconnait: estLateral,
    poses: [latHaut, latSouffle], sequence: [[0, 0, 400], [1, 1200, 400], [0, 1200, 0]],
  },
  // Planches précises.
  {
    id: "planche-toucher-epaule", nom: "Planche, toucher d'épaule",
    reconnait: (l) => (estPlanche(l) && /epaule/.test(s(l))) || /shoulder ?taps?/.test(s(l)),
    poses: [plancheTendus, tapeEpaule("D"), tapeEpaule("G")],
    sequence: [[0, 0, 150], [1, 350, 250], [0, 350, 150], [2, 350, 250], [0, 350, 0]],
  },
  {
    id: "planche-ecart-saute", nom: "Planche, écart sauté",
    reconnait: (l) => (estPlanche(l) && /ecart|jack/.test(s(l))) || /ecarter les jambes avec un saut/.test(s(l)),
    poses: [plancheTendus, plancheEnLAir, plancheEcart],
    sequence: [[0, 0, 150], [1, 160, 0], [2, 160, 150], [1, 160, 0], [0, 160, 0]],
  },
  {
    id: "mountain-climbers", nom: "Mountain climbers",
    reconnait: (l) => /mountain|climber|grimpeur/.test(s(l)),
    poses: [grimpeur("D"), grimpeur("G")],
    sequence: [[0, 0, 60], [1, 260, 60], [0, 260, 0]],
  },
  {
    id: "planche-jambe-gauche", nom: "Planche, jambe gauche levée", travail: "jambeG",
    reconnait: (l) => estPlanche(l) && coteDe(l) === "G",
    poses: [plancheAB, plancheJambeLevee("G")], sequence: [[0, 0, 400], [1, 800, 900], [0, 800, 0]],
  },
  {
    id: "planche-jambe-droite", nom: "Planche, jambe droite levée", travail: "jambeD",
    reconnait: (l) => estPlanche(l) && coteDe(l) === "D",
    poses: [plancheAB, plancheJambeLevee("D")], sequence: [[0, 0, 400], [1, 800, 900], [0, 800, 0]],
  },
  {
    id: "planche", nom: "Planche",
    reconnait: estPlanche,
    // Tenu : le bassin respire à peine.
    poses: [plancheAB, planche(true, 1.8)], sequence: [[0, 0, 400], [1, 1200, 400], [0, 1200, 0]],
  },
  // Sur le dos.
  {
    id: "dead-bug-gauche", nom: "Dead bug, jambe gauche", travail: "jambeG",
    reconnait: (l) => estDeadBug(l) && coteDe(l) === "G",
    poses: [deadBug("aucun"), deadBug("brasD-jambeG")], sequence: DEAD_BUG_SEQ,
  },
  {
    id: "dead-bug-droite", nom: "Dead bug, jambe droite", travail: "jambeD",
    reconnait: (l) => estDeadBug(l) && coteDe(l) === "D",
    poses: [deadBug("aucun"), deadBug("brasG-jambeD")], sequence: DEAD_BUG_SEQ,
  },
  {
    id: "dead-bug", nom: "Dead bug",
    reconnait: estDeadBug,
    poses: [deadBug("aucun"), deadBug("brasD-jambeG"), deadBug("brasG-jambeD")],
    sequence: [[0, 0, 250], [1, 900, 400], [0, 900, 250], [2, 900, 400], [0, 900, 0]],
  },
  {
    id: "hollow-hold", nom: "Hollow hold",
    reconnait: (l) => /hollow|banane/.test(s(l)),
    poses: [hollow(0), hollow(1.5)], sequence: [[0, 0, 400], [1, 1200, 400], [0, 1200, 0]],
  },
  {
    id: "russian-twist", nom: "Russian twist",
    reconnait: (l) => /russian|twist russe/.test(s(l)),
    poses: [russian("D"), russian(null), russian("G")],
    sequence: [[0, 0, 150], [1, 350, 0], [2, 350, 150], [1, 350, 0], [0, 350, 0]],
  },
  {
    id: "crunch-croise", nom: "Crunch croisé",
    reconnait: (l) => /genoux? vers (le |les )?coudes?|coudes? vers (le |les )?genou|crunch.*(crois|oblique)|bicycle/.test(s(l)),
    poses: [crunchCroise("D"), crunchCroise("G")], sequence: [[0, 0, 250], [1, 700, 250], [0, 700, 0]],
  },
  {
    id: "crunch-inverse", nom: "Crunch inversé",
    reconnait: (l) => /crunch.*invers|reverse crunch/.test(s(l)),
    poses: [crunchInverse(false), crunchInverse(true)], sequence: [[0, 0, 300], [1, 800, 300], [0, 900, 0]],
  },
  {
    id: "crunch", nom: "Crunch",
    reconnait: (l) => /crunch|enroulement/.test(s(l)) && !/invers/.test(s(l)),
    poses: [crunch(false), crunch(true)], sequence: [[0, 0, 250], [1, 700, 300], [0, 700, 0]],
  },
  {
    id: "touche-talons", nom: "Touche-talons",
    reconnait: (l) => /(touch|cherch)\w*.{0,30}talons?|heel touch/.test(s(l)),
    poses: [toucheTalon("D"), toucheTalon("G")], sequence: [[0, 0, 150], [1, 500, 150], [0, 500, 0]],
  },
  {
    id: "essuie-glace", nom: "Essuie-glace", face: true,
    reconnait: (l) => /essuie|wiper/.test(s(l)) || (/jambes? vers le ciel/.test(s(l)) && /lateral|droite.*gauche|gauche.*droite/.test(s(l))),
    poses: [essuieGlace(0), essuieGlace(-55), essuieGlace(55)],
    sequence: [[1, 0, 300], [0, 900, 100], [2, 900, 300], [0, 900, 100]],
  },
  {
    id: "releve-jambe-gauche", nom: "Levée de jambe gauche, allongé", travail: "jambeG",
    reconnait: (l) => estReleve(l) && coteDe(l) === "G",
    poses: [jambesLevees(0, 3), jambesLevees(0, 80)], sequence: LEVEE_SEQ,
  },
  {
    id: "releve-jambe-droite", nom: "Levée de jambe droite, allongé", travail: "jambeD",
    reconnait: (l) => estReleve(l) && coteDe(l) === "D",
    poses: [jambesLevees(3, 0), jambesLevees(80, 0)], sequence: LEVEE_SEQ,
  },
  {
    id: "releve-jambes", nom: "Relevés de jambes, allongé",
    reconnait: estReleve,
    poses: [jambesLevees(8, 8), jambesLevees(82, 82)], sequence: LEVEE_SEQ,
  },
  {
    id: "ciseaux", nom: "Ciseaux",
    reconnait: (l) => (/ciseau|flutter|battements? de jambes? dissoci/.test(s(l))) && !/saut|fente|debout/.test(s(l)),
    poses: [jambesLevees(26, 8), jambesLevees(8, 26)], sequence: [[0, 0, 30], [1, 300, 30], [0, 300, 0]],
  },
  {
    // Y au sol (21/12/2026) : sur le ventre, les bras montent en Y, les jambes restent posées.
    id: "y-au-sol", nom: "Y au sol",
    reconnait: (l) => /(^|\s)y (au sol|allonge|couche|sur le ventre)|\by.?raises?\b|bras en y/.test(s(l)),
    poses: [superman(false), yAuSol()], sequence: [[0, 0, 300], [1, 800, 800], [0, 800, 0]],
  },
  {
    id: "superman", nom: "Superman",
    reconnait: (l) => /super ?man|allonge sur le ventre/.test(s(l)),
    poses: [superman(false), superman(true)], sequence: [[0, 0, 300], [1, 800, 800], [0, 800, 0]],
  },
];
