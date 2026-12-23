// Fichier partagé app ↔ site : copie de App-Coach/lib/mini-courbe.ts — garder les deux identiques.
// La petite courbe au bas des vignettes de l'analyse (22/12/2026) : juste la forme, sans axe.
// Pur. Fichier partagé app ↔ site : Site-Coach/src/app/mini-courbe.ts en est la copie — garder les deux identiques.

/** Ce que dessine une vignette : une part (durée faite / prévue), des crans sur 10 (ressenti), des barres (séries de muscu) ou une courbe. */
export type Mini = { part?: number; crans?: number; mesure?: number | null; barres?: number[]; serie?: number[] | null };   // mesure : le coût réel, un cran violet parmi ceux du ressenti

/** Le trait et la surface dessous, dans un cadre large × haut ; null s'il n'y a rien à tracer. */
export function miniCourbe(serie: number[] | null | undefined, large: number, haut: number, points = 36): { trait: string; surface: string } | null {
  if (!serie || serie.length < 8 || !serie.some((x) => x > 0)) return null;
  const n = Math.min(points, serie.length), pas = serie.length / n;
  const moy = Array.from({ length: n }, (_, i) => {
    const l = serie.slice(Math.floor(i * pas), Math.max(Math.floor(i * pas) + 1, Math.floor((i + 1) * pas))).filter((x) => x > 0);
    return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
  });
  const vus = moy.filter((x): x is number => x != null);
  const min = Math.min(...vus), ecart = Math.max(...vus) - min || 1;
  let dernier = vus[0];
  const p = moy.map((x, i) => {
    dernier = x ?? dernier;
    return `${((i / (n - 1)) * large).toFixed(1)},${(haut - 2 - ((dernier - min) / ecart) * (haut - 4)).toFixed(1)}`;
  });
  return { trait: `M${p.join("L")}`, surface: `M0,${haut}L${p.join("L")}L${large},${haut}Z` };
}
