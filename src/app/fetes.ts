// Fichier partagé app ↔ site : copie de App-Coach/lib/fetes.ts — garder les deux identiques.
// Les fêtes (24/12/2026, Martin) : tout décembre, le bonhomme porte un bonnet rouge et il neige sur la
// carte du jour. Le calendrier du téléphone suffit : rien à allumer, rien à éteindre. Dessin pur, sans écran.
export type Saison = "noel";
type Pt = [number, number];
export type FormeFete = { k: "p"; d: string; f?: string; t?: string; e?: number; o?: number } | { k: "c"; a: Pt; r: number; c: string; o?: number };

/** Du 1er au 30 décembre, chaque année. */
export const saisonDuJour = (d = new Date()): Saison | null => (d.getMonth() === 11 && d.getDate() <= 30 ? "noel" : null);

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

type Trait = { pts: Pt[]; ton: string; ep: number } | { c: Pt; r: number; ton: string; ep: number };
/** Le bonnet du bonhomme en bâtons (allures.ts) : sa tête et le haut de son tronc suffisent à le poser. */
export function bonnetDeScene(formes: readonly Trait[]): FormeFete[] {
  const tete = formes.find((x) => "c" in x && x.ton === "pres" && !x.ep && x.r >= 7), tronc = formes.find((x) => "pts" in x && x.ton === "pres" && x.ep > 7.5);
  return tete && "c" in tete && tronc && "pts" in tronc ? bonnet(repereTete(tete.c, tronc.pts[0]), tete.r) : [];
}

/** Les flocons d'une carte : place en % de la largeur et de la hauteur, taille en points ; répartis sans rang ni paquet. */
export const FLOCONS = Array.from({ length: 34 }, (_, i) => ({ x: (i * 73.98) % 98, y: (i * 55.84) % 98, r: 1.4 + (i % 4) * 0.6 }));
/** Une chute complète, en ms : lente, pour ne pas gêner la lecture. */
export const CHUTE = 14_000;
