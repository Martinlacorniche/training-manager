// Fichier partagé app ↔ site : copie de App-Coach/lib/allures.ts — garder les deux identiques.
// Le bonhomme dans SON sport (Martin, 22/12/2026 : « Footing facile et ski de fond pas fou ») :
// il court, grimpe, pédale, nage, skie, marche ou pagaie, vers la droite, en boucle. Tout est
// calculé à partir des angles des articulations ; le composant (accueil/BonhommeSport) ne fait que tracer.
import { sansAccent } from "./mouvements/base";

type P = [number, number];
export type Allure = "course" | "trail" | "velo" | "natation" | "ski" | "marche" | "paddle";
// pres = membres proches ; loin = membres éloignés ; sport = matériel, à la couleur du sport ; decor = sol, fond.
export type Ton = "pres" | "loin" | "sport" | "decor";
export type Trace = { pts: P[]; ton: Ton; ep: number; plein?: true } | { c: P; r: number; ton: Ton; ep: number };   // ep 0 = disque plein ; plein = surface pâle

export const LARGE = 150, HAUT = 112;
export const CYCLE: Record<Allure, number> = { course: 760, trail: 900, velo: 1000, natation: 1900, ski: 1500, marche: 1200, paddle: 2400 };
const SOL = 106;

export function allurePour(s: { sport?: string | null; title?: string | null }): Allure | null {
  if (s.sport === "Run") return "course";
  if (s.sport === "Trail") return "trail";
  if (s.sport === "Vélo") return "velo";
  if (s.sport === "Natation") return "natation";
  if (s.sport !== "Autre") return null;
  const t = sansAccent(s.title || "");
  if (/paddle/.test(t)) return "paddle";
  if (/ski de fond|nordique|skating|ski-?roue/.test(t) && !/marche/.test(t)) return "ski";
  if (/marche|rando|balade|promenade/.test(t)) return "marche";
  return null;
}

const RAD = Math.PI / 180;
const mod = (x: number, n = 1) => ((x % n) + n) % n;
// Un point à `l` de `a`, à `deg` de la verticale vers le bas (+ = vers l'avant, à droite).
const au = (a: P, l: number, deg: number): P => [a[0] + l * Math.sin(deg * RAD), a[1] + l * Math.cos(deg * RAD)];
// Une courbe douce et périodique passant par [instant, valeur].
function courbe(k: P[], t: number): number {
  const n = k.length, x = mod(t);
  let i = n - 1;
  for (let j = 0; j < n; j++) if (k[j][0] <= x) i = j;
  const q = (j: number): P => [k[mod(j, n)][0] + Math.floor(j / n), k[mod(j, n)][1]];
  const a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2), l = c[0] - b[0], u = (x - b[0]) / l;
  const m1 = ((c[1] - a[1]) / (c[0] - a[0])) * l, m2 = ((d[1] - b[1]) / (d[0] - b[0])) * l;
  return (2 * u ** 3 - 3 * u ** 2 + 1) * b[1] + (u ** 3 - 2 * u ** 2 + u) * m1 + (3 * u ** 2 - 2 * u ** 3) * c[1] + (u ** 3 - u ** 2) * m2;
}
// L'articulation entre a et b ; `sens` choisit le côté du pli.
function pli(a: P, b: P, l1: number, l2: number, sens: 1 | -1): P {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01) || 1;
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), n = Math.hypot(dx, dy) || 1;
  return [a[0] + (k * dx - sens * h * dy) / n, a[1] + (k * dy + sens * h * dx) / n];
}

// À pied : la hanche et le genou au fil de la foulée (0 = le pied se pose).
type Foulee = { cuisse: P[]; genou: P[]; pied: P[]; buste: number; bras: number; coude: number; saut: number };
const COURSE: Foulee = {
  cuisse: [[0, 30], [0.15, 12], [0.36, -26], [0.5, -12], [0.7, 42], [0.85, 48]],
  genou: [[0, 14], [0.15, 38], [0.36, 14], [0.52, 88], [0.68, 104], [0.86, 50]],
  pied: [[0, 100], [0.15, 90], [0.36, 45], [0.55, 40], [0.8, 95]],
  buste: 9, bras: 42, coude: 95, saut: 5,
};
const MARCHE: Foulee = {
  cuisse: [[0, 24], [0.25, 4], [0.5, -20], [0.62, -8], [0.8, 26]],
  genou: [[0, 4], [0.15, 14], [0.4, 6], [0.62, 52], [0.8, 34]],
  pied: [[0, 108], [0.12, 90], [0.4, 88], [0.58, 50], [0.8, 96]],
  buste: 3, bras: 26, coude: 22, saut: 0,
};
const SKI: Foulee = {
  cuisse: [[0, 34], [0.25, 18], [0.5, -24], [0.62, -20], [0.85, 26]],
  genou: [[0, 38], [0.25, 34], [0.5, 12], [0.65, 22], [0.85, 42]],
  pied: [[0, 90], [0.4, 88], [0.55, 66], [0.8, 90]],
  buste: 27, bras: 50, coude: 28, saut: 0,
};
function aPied(f: Foulee, t: number, x: number) {
  const jambe = (u: number, h: P) => {
    const c = courbe(f.cuisse, u), g = au(h, 22, c), ch = au(g, 22, c - courbe(f.genou, u));
    return [h, g, ch, au(ch, 8, courbe(f.pied, u))] as P[];
  };
  const bas = Math.max(...[t, t + 0.5].flatMap((u) => jambe(u, [x, 0]).slice(2).map((p) => p[1])));
  const vol = f.saut * Math.max(0, -Math.cos((mod(t * 2) - 0.36) * 2 * Math.PI));
  const hanche: P = [x, SOL - 3 - bas - vol], epaule = au(hanche, 29, 180 - f.buste), tete = au(epaule, 15, 180 - f.buste - 4);
  const bras = (u: number) => {
    const a = f.bras * -Math.cos((u - 0.05) * 2 * Math.PI) - 4, c = au(epaule, 15, a);
    return [epaule, c, au(c, 15, a + f.coude)] as P[];
  };
  return { hanche, epaule, tete, jD: jambe(t, hanche), jG: jambe(t + 0.5, hanche), bD: bras(t), bG: bras(t + 0.5) };
}
const corps = (b: ReturnType<typeof aPied>): Trace[] => [
  { pts: b.bG, ton: "loin", ep: 6 }, { pts: b.jG, ton: "loin", ep: 6 },
  { pts: [b.epaule, b.hanche], ton: "pres", ep: 9 }, { c: b.tete, r: 8.5, ton: "pres", ep: 0 },
  { pts: b.jD, ton: "pres", ep: 7 }, { pts: b.bD, ton: "pres", ep: 6 },
];
// Le sol qui défile sous lui : c'est ce qui dit qu'il avance. `n` = pas entiers par cycle, pour boucler sans saut.
const defile = (t: number, y: number, pas: number, long: number, n = 1): Trace[] =>
  Array.from({ length: Math.ceil(LARGE / pas) + 1 }, (_, i) => i * pas - mod(t * n) * pas)
    .map((x): P => [Math.max(4, x), Math.min(LARGE - 4, x + long)]).filter(([a, b]) => b > a)
    .map(([a, b]) => ({ pts: [[a, y], [b, y]], ton: "decor", ep: 2.5 }));
const vague = (t: number, y: number, haut: number): P[] =>
  Array.from({ length: 48 }, (_, i): P => [4 + (i * (LARGE - 8)) / 47, y + haut * Math.sin((i / 47) * 6 * Math.PI + t * 2 * Math.PI)]);

export function scene(a: Allure, t: number): Trace[] {
  if (a === "course") return [...defile(t, SOL + 1, 38, 26, 2), ...corps(aPied(COURSE, t, 74))];
  if (a === "marche") return [...defile(t, SOL + 1, 38, 26, 1), ...corps(aPied(MARCHE, t, 74))];
  if (a === "trail") {
    // Une vraie montée : le sol est plein et défile, deux sapins plus haut, bâtons en main et sac au dos.
    const pente = (p: P): P => [p[0], p[1] - (p[0] - 75) * 0.36 - 25];
    const petit = (p: P): P => pente([72 + (p[0] - 72) * 0.76, SOL + (p[1] - SOL) * 0.76]);
    const c = aPied({ ...COURSE, buste: 20, bras: 34, coude: 70, saut: 2 }, t, 72);
    const baton = (m: P, u: number, ton: Ton): Trace => {
      const y = SOL - 9 * Math.max(0, Math.sin((u - 0.52) * -2 * Math.PI)), dy = y - m[1];
      return { pts: [m, [m[0] - Math.sqrt(Math.max(40, 52 * 52 - dy * dy)), y]].map((p) => petit(p as P)), ton, ep: 2.5 };
    };
    // Fixes, devant lui : jamais dans ses jambes (Martin, 22/12/2026).
    const sapin = (x: number, k: number): Trace[] => {
      const b = pente([x, SOL]), q = (dx: number, dy: number): P => [b[0] + dx * k, b[1] - dy * k];
      return [{ pts: [b, q(0, 7)], ton: "sport", ep: 3 },
        { pts: [q(-9, 7), q(0, 19), q(9, 7), q(-9, 7)], ton: "sport", ep: 2, plein: true },
        { pts: [q(-7, 16), q(0, 28), q(7, 16), q(-7, 16)], ton: "sport", ep: 2, plein: true }];
    };
    const dos = (l: number, d: number): P => { const v = au(c.hanche, l, 160); return [v[0] - d * Math.cos(20 * RAD), v[1] - d * Math.sin(20 * RAD)]; };
    return [
      { pts: [[4, 62], [26, 22], [36, 36], [48, 14], [70, 50]], ton: "decor", ep: 2.5 },
      ...sapin(119, 0.8), ...sapin(136, 1.1),
      { pts: [pente([3, SOL + 2]), pente([LARGE - 3, SOL + 2]), [LARGE - 3, HAUT - 2], [3, HAUT - 2]], ton: "sport", ep: 0, plein: true },
      { pts: [pente([3, SOL + 2]), pente([LARGE - 3, SOL + 2])], ton: "sport", ep: 3.5 },
      ...defile(t, SOL + 11, 38, 14, 2).map((x): Trace => ("pts" in x ? { ...x, pts: x.pts.map(pente) } : x)).filter((x) => "pts" in x && x.pts[0][0] > 34),
      baton(c.bG[2], t + 0.5, "loin"),
      ...corps(c).map((x): Trace => ("pts" in x ? { ...x, pts: x.pts.map(petit), ep: x.ep * 0.85 } : { ...x, c: petit(x.c), r: 7 })),
      { pts: [dos(12, 8), dos(24, 8)].map(petit), ton: "sport", ep: 8 },
      baton(c.bD[2], t, "sport"),
    ];
  }
  if (a === "ski") {
    const b = aPied(SKI, t, 74);
    const ski = (j: P[], ton: Ton): Trace => {
      const [ch, bout] = [j[2], j[3]], leve = Math.max(0, SOL - 3 - bout[1]);
      const y = SOL - leve * 0.5, inc = Math.max(0, bout[1] - ch[1] - 2) * 0.35;
      return { pts: [[bout[0] - 34, y - inc], [bout[0] + 20, y], [bout[0] + 27, y - 5]], ton, ep: 3 };
    };
    // Le bâton : planté derrière la main quand elle tire, il décolle un peu quand elle revient.
    const baton = (m: P, u: number, ton: Ton): Trace => {
      const y = SOL - 9 * Math.max(0, Math.sin((u - 0.52) * -2 * Math.PI)), dy = y - m[1];
      return { pts: [m, [m[0] - Math.sqrt(Math.max(60, 50 * 50 - dy * dy)), y]], ton, ep: 2.5 };
    };
    const flocons: Trace[] = [[22, 18, 1], [48, 52, 2], [112, 10, 1], [134, 46, 2], [128, 78, 1], [14, 74, 1]].map(([x, y, v]) => ({ c: [x, mod(y + t * 100 * v, 100)] as P, r: 2, ton: "decor", ep: 0 }));
    return [...flocons, { pts: [[4, SOL + 3], [LARGE - 4, SOL + 3]], ton: "decor", ep: 2.5 }, baton(b.bG[2], t + 0.5, "loin"), ski(b.jG, "decor"), ...corps(b), ski(b.jD, "sport"), baton(b.bD[2], t, "sport")];
  }
  if (a === "velo") {
    const ar: P = [38, 84], av: P = [114, 84], ped: P = [70, 86], selle: P = [58, 47], guidon: P = [104, 50];
    const hanche: P = [58, 40], epaule: P = [83, 20], main: P = [107, 47];
    const jambe = (u: number): P[] => {
      const p: P = [ped[0] + 10 * Math.sin(u * 2 * Math.PI), ped[1] - 10 * Math.cos(u * 2 * Math.PI)], ch: P = [p[0] - 5, p[1] - 5];
      return [hanche, pli(hanche, ch, 27, 27, -1), ch, [p[0] + 4, p[1] - 1]];
    };
    const roue = (c: P): Trace[] => [{ c, r: 21, ton: "sport", ep: 4 }, ...[0, 1, 2].map((i): Trace => {
      const x = (t + i / 3) * 2 * Math.PI; return { pts: [c, [c[0] + 18 * Math.cos(x), c[1] + 18 * Math.sin(x)]], ton: "decor", ep: 1.5 };
    })];
    const bras: P[] = [epaule, pli(epaule, main, 20, 19, 1), main];
    return [...defile(t, SOL + 1, 38, 26, 2), { pts: jambe(t + 0.5), ton: "loin", ep: 6 }, ...roue(ar), ...roue(av),
      { pts: [ar, ped, [99, 56], [62, 58], ar], ton: "sport", ep: 4 }, { pts: [ped, selle], ton: "sport", ep: 4 }, { pts: [[52, 47], [65, 47]], ton: "sport", ep: 5 },
      { pts: [av, [99, 56], guidon, [110, 50]], ton: "sport", ep: 4 },
      { pts: [epaule, hanche], ton: "pres", ep: 9 }, { c: [96, 11], r: 8.5, ton: "pres", ep: 0 }, { pts: jambe(t), ton: "pres", ep: 7 }, { pts: bras, ton: "pres", ep: 6 }];
  }
  if (a === "natation") {
    const roulis = 1.5 * Math.sin(t * 4 * Math.PI), epaule: P = [90, 56 + roulis], hanche: P = [58, 61];
    const bras = (u: number): P[] => {
      // Tendu devant et sous l'eau, coude haut quand il revient par-dessus.
      const x = u * 360, plie = Math.max(0, -Math.sin(x * RAD)) * 62, c: P = [epaule[0] + 17 * Math.cos(x * RAD), epaule[1] + 17 * Math.sin(x * RAD)];
      return [epaule, c, [c[0] + 18 * Math.cos((x + plie) * RAD), c[1] + 18 * Math.sin((x + plie) * RAD)]];
    };
    const jambe = (u: number): P[] => {
      const b = 13 * Math.sin(u * 6 * Math.PI), g = au(hanche, 20, -82 + b), ch = au(g, 19, -82 + b * 0.4 - 7);
      return [hanche, g, ch, au(ch, 8, -78 + b)];
    };
    return [{ pts: bras(t + 0.5), ton: "loin", ep: 6 }, { pts: jambe(t + 0.5), ton: "loin", ep: 6 },
      { pts: [epaule, hanche], ton: "pres", ep: 9 }, { c: [105, 53 + roulis], r: 8.5, ton: "pres", ep: 0 }, { pts: jambe(t), ton: "pres", ep: 7 }, { pts: bras(t), ton: "pres", ep: 6 },
      { pts: vague(t, 70, 3), ton: "sport", ep: 4 }, { pts: vague(t + 0.35, 86, 2.5), ton: "decor", ep: 3 }, { pts: vague(t + 0.7, 99, 2), ton: "decor", ep: 2.5 }];
  }
  // Paddle : debout sur la planche, la pagaie plonge devant et ressort derrière.
  const o = 1.5 * Math.sin(t * 2 * Math.PI), tire = -Math.cos(t * 2 * Math.PI), hanche: P = [66, 54 + o], epaule = au(hanche, 29, 180 - 10 + 7 * tire);
  const pied = (x: number): P[] => { const ch: P = [x, 88 + o]; return [hanche, pli(hanche, ch, 19, 18, -1), ch, [x + 8, 89 + o]]; };
  const haut: P = [epaule[0] + 19 + 3 * tire * -1, epaule[1] - 6], bout: P = [92 - 20 * tire, 101 - 8 * Math.max(0, Math.sin(t * -2 * Math.PI))];
  const mil: P = [haut[0] + (bout[0] - haut[0]) * 0.42, haut[1] + (bout[1] - haut[1]) * 0.42], pale: P = [haut[0] + (bout[0] - haut[0]) * 0.8, haut[1] + (bout[1] - haut[1]) * 0.8];
  return [{ pts: [epaule, pli(epaule, mil, 16, 16, 1), mil], ton: "loin", ep: 6 }, { pts: pied(74), ton: "loin", ep: 6 },
    { pts: [epaule, hanche], ton: "pres", ep: 9 }, { c: au(epaule, 15, 172), r: 8.5, ton: "pres", ep: 0 }, { pts: pied(60), ton: "pres", ep: 7 },
    { pts: [haut, bout], ton: "sport", ep: 3 }, { pts: [pale, bout], ton: "sport", ep: 7 }, { pts: [epaule, pli(epaule, haut, 13, 13, 1), haut], ton: "pres", ep: 6 },
    { pts: [[22, 92 + o], [112, 92 + o], [124, 87 + o]], ton: "sport", ep: 6 }, { pts: vague(t, 101, 2.5), ton: "decor", ep: 3 }];
}
