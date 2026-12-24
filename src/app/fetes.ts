// Fichier partagé app ↔ site : copie de App-Coach/lib/fetes.ts — garder les deux identiques.
// Les fêtes (24/12/2026, Martin) : tout décembre, le bonhomme porte un bonnet rouge et il neige sur la
// carte du jour ; du 31 décembre au 3 janvier, chapeau pointu et feux d'artifice. Le calendrier du téléphone suffit : rien à allumer, rien à éteindre. Dessin pur, sans écran.
export type Saison = "noel" | "nouvelan";
type Pt = [number, number];
export type FormeFete = { k: "p"; d: string; f?: string; t?: string; e?: number; o?: number } | { k: "c"; a: Pt; r: number; c: string; o?: number };

/** Noël du 1er au 30 décembre, le Nouvel An du 31 décembre au 3 janvier, chaque année. */
export const saisonDuJour = (d = new Date()): Saison | null => (d.getMonth() === 11 ? (d.getDate() <= 30 ? "noel" : "nouvelan") : d.getMonth() === 0 && d.getDate() <= 3 ? "nouvelan" : null);
/** L'année que raconte le film du Nouvel An : celle qui finit, puis celle qui vient de finir. */
export const anneeDuFilm = (d = new Date()) => d.getFullYear() - (d.getMonth() === 0 ? 1 : 0);

/** Le repère d'une tête : (devant, haut) → un point du dessin. `sens` : -1 s'il regarde à gauche. */
export function repereTete(tete: readonly number[], epaule: readonly number[], sens = 1): (a: number, b: number) => Pt {
  const dx = tete[0] - epaule[0], dy = tete[1] - epaule[1], n = Math.hypot(dx, dy) || 1, u = [dx / n, dy / n], v = [-u[1] * sens, u[0] * sens];
  return (a, b) => [tete[0] + v[0] * a + u[0] * b, tete[1] + v[1] * a + u[1] * b];
}

/** Le bonnet, posé sur une tête de rayon `r` : la pointe retombe derrière, avec son pompon. Allongé, il repose au sol. */
export function bonnet(T: (a: number, b: number) => Pt, r: number): FormeFete[] {
  const k = r / 10, sol = ([x, y]: Pt, h = 0): Pt => [x, Math.min(y, 112 - h)], p = (a: number, b: number) => sol(T(a * k, b * k)).map((x) => x.toFixed(1)).join(" ");
  const pompon = sol(T(-17 * k, 6 * k), 4 * k);
  const bord = `M${p(-10.2, 4)}L${p(9.8, 5.6)}`;
  return [
    { k: "p", d: `M${p(9.6, 5)}Q${p(6, 19)} ${p(-5, 19)}Q${p(-15, 18)} ${p(-17, 7)}Q${p(-13, 11)} ${p(-10, 3.6)}Z`, f: "#dc2626" },
    { k: "p", d: bord, t: "#cbd5e1", e: 6 * k }, { k: "p", d: bord, t: "#ffffff", e: 5 * k },
    { k: "c", a: pompon, r: 4 * k, c: "#cbd5e1" }, { k: "c", a: pompon, r: 3.5 * k, c: "#ffffff" },
  ];
}

/** Le chapeau pointu du Nouvel An, jaune et rose. */
function pointu(T: (a: number, b: number) => Pt, r: number): FormeFete[] {
  const k = r / 10, sol = ([x, y]: Pt, h = 0): Pt => [x, Math.min(y, 112 - h)], p = (a: number, b: number) => sol(T(a * k, b * k)).map((x) => x.toFixed(1)).join(" ");
  return [
    { k: "p", d: `M${p(-8, 6)}L${p(0, 24)}L${p(8, 6)}Z`, f: "#facc15" },
    { k: "p", d: `M${p(-5.4, 12)}L${p(6.2, 10)}M${p(-2.7, 18)}L${p(3.8, 15.5)}`, t: "#ec4899", e: 2.4 * k },
    { k: "c", a: sol(T(0, 25 * k), 3.2 * k), r: 3.2 * k, c: "#ec4899" },
  ];
}
/** Ce qu'il a sur la tête selon la fête. */
export const coiffe = (s: Saison, T: (a: number, b: number) => Pt, r: number) => (s === "noel" ? bonnet : pointu)(T, r);

/** Les feux d'artifice : place en % de la carte, rayon en points, couleur, départ (0 à 1 du cycle). */
export const FEUX = [
  { x: 24, y: 24, r: 30, c: "#f472b6", d: 0 }, { x: 78, y: 18, r: 25, c: "#f59e0b", d: 0.35 },
  { x: 88, y: 58, r: 21, c: "#22c55e", d: 0.65 }, { x: 10, y: 66, r: 19, c: "#60a5fa", d: 0.5 },
];
export const CYCLE_FEU = 2600;
/** Les traits d'un feu, dans un carré de côté 100. */
export const BRANCHES = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * Math.PI, q = (l: number): Pt => [50 + Math.cos(a) * l, 50 + Math.sin(a) * l]; return { a: q(17), b: q(37), bout: q(46) }; });

type Trait = { pts: Pt[]; ton: string; ep: number } | { c: Pt; r: number; ton: string; ep: number };
/** La coiffe du bonhomme en bâtons (allures.ts) : sa tête et le haut de son tronc suffisent à le poser. */
export function coiffeDeScene(s: Saison, formes: readonly Trait[]): FormeFete[] {
  const tete = formes.find((x) => "c" in x && x.ton === "pres" && !x.ep && x.r >= 7), tronc = formes.find((x) => "pts" in x && x.ton === "pres" && x.ep > 7.5);
  return tete && "c" in tete && tronc && "pts" in tronc ? coiffe(s, repereTete(tete.c, tronc.pts[0]), tete.r) : [];
}

/** Les flocons d'une carte : place en % de la largeur et de la hauteur, taille en points ; répartis sans rang ni paquet. */
export const FLOCONS = Array.from({ length: 34 }, (_, i) => ({ x: (i * 73.98) % 98, y: (i * 55.84) % 98, r: 1.4 + (i % 4) * 0.6 }));
/** Une chute complète, en ms : lente, pour ne pas gêner la lecture. */
export const CHUTE = 14_000;
