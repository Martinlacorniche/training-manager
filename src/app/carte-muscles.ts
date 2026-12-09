// Fichier partagé app ↔ site : copie de App-Coach/lib/carte-muscles.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// Le dessin de la carte des muscles (09/12/2026) : deux silhouettes, devant et
// derrière, en homme ou en femme. Pur : rend des chemins SVG (attribut « d »),
// que l'app (react-native-svg) et le site (SVG du navigateur) dessinent tels
// quels. Le site en a une copie identique (Site-Coach/src/app/carte-muscles.ts).
//
// Repère : chaque silhouette tient dans 100 × 200, l'axe du corps en x = 50.
// On ne décrit que la moitié gauche (de l'image) ; la droite est son miroir.
// Chaque forme = quelques points, reliés par une courbe douce et fermée.
// ─────────────────────────────────────────────────────────────────────────
import type { Zone } from "./muscles";

export const CARTE_LARGEUR = 100;
export const CARTE_HAUTEUR = 200;
/** Le cadre utile d'une silhouette (x, y, largeur, hauteur) : les marges vides sont coupées. */
export const CADRE = { x: 20, y: 0, l: 60, h: 196 } as const;

type P = [number, number];
export type Sexe = "M" | "F";
export type Vue = { corps: string[]; cheveux: string[]; zones: { zone: Zone; d: string }[] };

const r1 = (v: number) => Math.round(v * 10) / 10;
const miroir = (pts: P[]): P[] => pts.map(([x, y]) => [CARTE_LARGEUR - x, y]);

/** Courbe fermée et douce passant par les points (Catmull-Rom → Bézier). */
function lisse(pts: P[], tension = 1): string {
  const n = pts.length;
  const at = (i: number) => pts[(i + n) % n];
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const k = tension / 6;
    const c1: P = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2: P = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d + "Z";
}
/** Une forme et son miroir (les deux côtés du corps). */
const paire = (pts: P[], tension?: number) => [lisse(pts, tension), lisse(miroir(pts).reverse(), tension)];
/** Une forme symétrique : la moitié gauche de haut en bas, la droite s'en déduit. */
const entier = (moitie: P[], tension?: number) => lisse([...moitie, ...miroir(moitie).reverse()], tension);

// Un pavé aux coins arrondis (les carreaux des abdos).
function pave(x1: number, y1: number, x2: number, y2: number, r: number): string {
  return `M${r1(x1 + r)} ${y1}H${r1(x2 - r)}Q${x2} ${y1} ${x2} ${r1(y1 + r)}V${r1(y2 - r)}Q${x2} ${y2} ${r1(x2 - r)} ${y2}H${r1(x1 + r)}Q${x1} ${y2} ${x1} ${r1(y2 - r)}V${r1(y1 + r)}Q${x1} ${y1} ${r1(x1 + r)} ${y1}Z`;
}
const pavePaire = (x1: number, y1: number, x2: number, y2: number, r: number) => [pave(x1, y1, x2, y2, r), pave(100 - x2, y1, 100 - x1, y2, r)];

// Les proportions : l'homme a les épaules larges et les membres épais, la femme
// la taille marquée, les hanches plus larges et les cheveux longs.
type Gabarit = { ep: number; aisselle: number; taille: number; hanche: number; bras: number; cuisse: number; cou: number };
const GABARIT: Record<Sexe, Gabarit> = {
  M: { ep: 26, aisselle: 18.2, taille: 14, hanche: 15.6, bras: 10, cuisse: 15.4, cou: 5.4 },
  F: { ep: 20.4, aisselle: 14.4, taille: 10.6, hanche: 18.4, bras: 7.6, cuisse: 16, cou: 4.2 },
};

function silhouette(g: Gabarit, dos: boolean): string[] {
  const E = 50 - g.ep, A = 50 - g.aisselle, T = 50 - g.taille, H = 50 - g.hanche;
  const tete = entier([[50, 4.5], [43.8, 6.8], [41.6, 13.5], [42.4, 20.5], [45.5, 25.8], [50, 27.2]]);
  const cou = entier([[50 - g.cou, 22], [50 - g.cou - 0.4, 30], [50 - g.cou - 3, 33.5], [50, 34]]);
  // Le tronc, des trapèzes au bas du bassin.
  const tronc = entier([
    [50 - g.cou - 1, 29.5], [E + 9, 33.5], [E + 3.5, 36], [E + 1.5, 41], [A, 50], [A + 0.6, 62],
    [T, 84], [H + 0.5, 96], [H, 104], [H + 2, 112], [46, 117], [50, 118],
  ]);
  // Le bras qui pend, légèrement écarté du corps.
  const b = g.bras;
  const bras = paire([
    [E + 4, 36], [E - 0.5, 40], [E - 1.8, 50], [E - 1.8, 62], [E - 1.2, 72], [E - 0.6, 84], [E + 0.6, 96],
    [E + 0.3, 103], [E + 1.6, 110], [E + 3.4, 112], [E + 5.2, 109], [E + b * 0.62, 102], [E + b * 0.72, 96],
    [E + b * 0.86, 84], [E + b * 0.9, 72], [E + b + 0.5, 60], [A + 1, 50], [E + 9, 38],
  ]);
  // La jambe, de la hanche au pied.
  const c = g.cuisse;
  const jambe = paire([
    [H, 103], [H - 0.6, 116], [H + 1.2, 130], [H + 3.4, 142], [H + 2.8, 152], [H + 3.6, 164], [H + 6.2, 182],
    [H + 5.4, 188], [H + (dos ? 6.5 : 4.5), 193], [H + 10.5, 193.5], [H + 11.3, 188], [H + 10.6, 182],
    [H + 12.4, 164], [H + 12.6, 152], [H + c - 1.6, 141], [H + c, 128], [49.4, 117], [47, 112],
  ]);
  return [tete, cou, tronc, ...bras, ...jambe];
}

// Les cheveux : courts pour l'homme ; pour la femme, une queue de cheval (vue de dos) et des mèches le long du visage (devant).
function cheveux(sexe: Sexe, dos: boolean): string[] {
  if (sexe === "M") return dos
    ? [entier([[50, 3.8], [43.4, 6.2], [41, 12.5], [41.8, 19], [44, 21.5], [50, 22]])]
    : [entier([[50, 3.8], [43.4, 6.2], [41, 12.5], [42, 13], [45, 9.4], [50, 8.8]])];
  // Femme : un chignon haut, visible des deux côtés.
  const chignon = lisse([[50, 0.6], [53.4, 2.2], [53.6, 5.6], [50, 7], [46.4, 5.6], [46.6, 2.2]]);
  return dos
    ? [chignon, entier([[50, 3.6], [43.2, 6], [40.8, 12.5], [41.2, 20], [43.6, 24.2], [50, 25]])]
    : [chignon, entier([[50, 3.6], [43.2, 6], [40.8, 12.5], [41.4, 18], [42.8, 17.6], [44, 11], [50, 9.2]])];
}

function devant(g: Gabarit, sexe: Sexe): Vue {
  const E = 50 - g.ep, A = 50 - g.aisselle, T = 50 - g.taille, H = 50 - g.hanche, b = g.bras;
  const z: { zone: Zone; d: string }[] = [];
  const ajoute = (zone: Zone, ds: string[]) => ds.forEach((d) => z.push({ zone, d }));
  ajoute("epaules", paire([[E + 6.5, 35.5], [E + 1.8, 37.6], [E - 0.6, 43], [E - 0.4, 50.5], [E + 2.2, 52], [E + 5.5, 46], [E + 8.5, 39.5]]));
  ajoute("pectoraux", sexe === "F"
    ? paire([[48.6, 41], [44.4, 38.8], [E + 9, 41.2], [E + 6.8, 47], [A + 2.2, 53.4], [42, 57.6], [46.4, 57], [48.6, 52.6]])
    : paire([[48.6, 38], [41, 37.2], [E + 9.2, 40.8], [E + 7.4, 47], [A + 2.6, 54], [40, 58], [46.6, 57.4], [48.6, 54.5]]));
  ajoute("bras", paire([[E - 0.6, 53.5], [E - 1, 61], [E + 0.2, 69], [E + 3.2, 71.2], [E + b * 0.78, 66], [E + b * 0.86, 58], [E + b * 0.7, 53.5], [E + 3, 51.5]]));
  // Les abdos : trois carreaux de chaque côté, puis le bas du ventre.
  const ax = sexe === "F" ? 44 : 43.2;
  ajoute("abdos", [
    ...pavePaire(ax, 60.6, 49.1, 69.4, 2.2), ...pavePaire(ax - 0.2, 70.4, 49.1, 79.4, 2.2), ...pavePaire(ax - 0.2, 80.4, 49.1, 89.4, 2.2),
    ...paire([[49.1, 90.4], [ax + 0.4, 90.4], [ax + 0.4, 95], [ax + 2.6, 100.6], [49.1, 104.2]]),
  ]);
  ajoute("obliques", paire([[ax - 1.2, 61], [A + 1.4, 58.6], [A + 2.4, 69], [T + 1, 82], [T + 2.6, 92], [ax - 0.6, 99.5], [ax - 1.4, 88], [ax - 1.4, 72]]));
  // Hanches, vu de devant : l'intérieur des cuisses (adducteurs).
  ajoute("hanches", paire([[49, 117.6], [44.8, 115.4], [44, 121.4], [46.2, 128.6], [48.7, 127.6]]));
  ajoute("quadriceps", paire([
    [H + 1.6, 105], [H + 0.1, 117], [H + 1.5, 130], [H + 4.6, 139.8], [H + 9, 141.6], [H + 12.6, 138.6],
    [H + 13.2, 133], [45.4, 130], [43.2, 123.6], [42.8, 115.8], [H + 7, 106.6],
  ]));
  ajoute("mollets", paire([[H + 4.4, 149], [H + 3.9, 161], [H + 6.4, 176], [H + 8.4, 176], [H + 9.8, 162], [H + 10, 150], [H + 7.2, 146.4]]));
  return { corps: silhouette(g, false), cheveux: cheveux(sexe, false), zones: z };
}

function derriere(g: Gabarit, sexe: Sexe): Vue {
  const E = 50 - g.ep, A = 50 - g.aisselle, T = 50 - g.taille, H = 50 - g.hanche, b = g.bras;
  const z: { zone: Zone; d: string }[] = [];
  const ajoute = (zone: Zone, ds: string[]) => ds.forEach((d) => z.push({ zone, d }));
  ajoute("epaules", paire([[E + 7, 36.2], [E + 1.8, 37.6], [E - 0.6, 43], [E - 0.4, 50.5], [E + 2.2, 52], [E + 5.8, 46], [E + 8.8, 40.5]]));
  // Le dos : les trapèzes (haut) puis les grands dorsaux (côtés).
  ajoute("dos", [entier([[48.6, 27.5], [50 - g.cou - 1.4, 30.8], [E + 9, 34.4], [E + 9.8, 38.5], [43, 44], [46.5, 52], [48.6, 54]])]);
  ajoute("dos", paire([[48.6, 57], [43, 47.6], [E + 10, 42], [A + 0.4, 50.5], [A + 1.8, 62], [T + 2.2, 76], [42.5, 81], [48.6, 77.5]]));
  ajoute("bras", paire([[E - 0.6, 53.5], [E - 1, 61], [E + 0.2, 69], [E + 3.2, 71.2], [E + b * 0.78, 66], [E + b * 0.86, 58], [E + b * 0.7, 53.5], [E + 3, 51.5]]));
  ajoute("lombaires", paire([[48.8, 81], [44, 83.4], [42.6, 89.5], [43.6, 95.4], [48.8, 97]]));
  // Hanches, vu de derrière : le haut et le côté des fesses (moyen fessier).
  ajoute("hanches", paire([[41.8, 93.2], [T + 0.6, 92.6], [H + 0.5, 99], [H + 0.9, 106], [H + 3.2, 103.4], [38.6, 99]]));
  ajoute("fessiers", sexe === "F"
    ? paire([[48.8, 99.6], [42.6, 99.4], [H + 4.2, 104], [H + 1.6, 110.5], [H + 3.6, 118.4], [41, 121], [48.8, 118]])
    : paire([[48.8, 99.8], [42.6, 99.8], [H + 4.4, 104], [H + 2, 110], [H + 4.2, 117], [41.4, 119.5], [48.8, 116.6]]));
  ajoute("ischios", paire([[H + 1.4, 121.4], [H + 1.6, 131], [H + 4.6, 139.5], [H + 9, 140.8], [H + 12.6, 137], [48.4, 126], [47.4, 122.4], [42, 123.4]]));
  ajoute("mollets", paire([[H + 4, 147.6], [H + 3, 156], [H + 4.6, 166], [H + 7.6, 171.5], [H + 10.4, 166], [H + 12.2, 156], [H + 11.6, 147.6], [H + 7.8, 144.8]]));
  return { corps: silhouette(g, true), cheveux: cheveux(sexe, true), zones: z };
}

const CACHE: Partial<Record<Sexe, { devant: Vue; derriere: Vue }>> = {};
/** Les deux vues (devant, derrière) d'une silhouette d'homme (« M ») ou de femme (« F »). */
export function formesCorps(sexe: Sexe): { devant: Vue; derriere: Vue } {
  return (CACHE[sexe] ??= { devant: devant(GABARIT[sexe], sexe), derriere: derriere(GABARIT[sexe], sexe) });
}

/** Les couleurs : le corps, une zone au repos, puis 4 teintes d'orange (plus c'est foncé, plus ça a travaillé). */
export const COULEURS_MUSCLES = {
  corps: "#e9eef4",
  cheveux: "#cfd8e3",
  trait: "#ffffff",
  niveaux: ["#d6dee8", "#fed7aa", "#fdba74", "#f97316", "#c2410c"] as const,
};
