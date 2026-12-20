// D+ et D- de chaque tour (20/12/2026). La D+ vient de la source (activite_series.d_plus) ;
// la D- s'en déduit avec l'altitude au début et à la fin du tour : D- = D+ − (alt fin − alt début).
// Fichier partagé app ↔ site : copie identique dans Site-Coach/src/app/denivele-tours.ts.

// Un point GPS à plus de 25 m de ses deux voisins, dans un sens puis dans l'autre, est un saut (vu le 20/12 : 277 m entre deux 428 m).
const SAUT = 25;
// Pente moyenne au-delà de 40 % entre le début et la fin d'un tour : l'altitude n'est pas fiable (GPS qui se cale).
const PENTE_MAX = 0.4;

function points(t: number[], alt: (number | null)[]): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < Math.min(t.length, alt.length); i++) if (alt[i] != null && Number.isFinite(alt[i] as number)) pts.push([t[i], alt[i] as number]);
  // Un vrai saut monte puis redescend (ou l'inverse) : une pente régulière n'est jamais touchée.
  return pts.filter(([, a], i) => {
    if (i === 0 || i === pts.length - 1) return true;
    const avant = a - pts[i - 1][1], apres = pts[i + 1][1] - a;
    return !(Math.abs(avant) > SAUT && Math.abs(apres) > SAUT && Math.sign(avant) !== Math.sign(apres));
  });
}

/** Altitude au temps s, interpolée entre deux points du flux (sauts GPS retirés) ; null si rien d'utilisable. */
export function altitudeA(t: number[], alt: (number | null)[], s: number): number | null {
  const pts = points(t, alt);
  if (!pts.length) return null;
  if (s <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (s <= pts[i][0]) {
      const [t0, a0] = pts[i - 1], [t1, a1] = pts[i];
      return t1 === t0 ? a1 : a0 + ((a1 - a0) * (s - t0)) / (t1 - t0);
    }
  }
  return pts[pts.length - 1][1];
}

const mediane = (v: number[]) => { const x = [...v].sort((a, b) => a - b); const k = x.length >> 1; return x.length % 2 ? x[k] : (x[k - 1] + x[k]) / 2; };

/** Altitude d'un bout de tour : la médiane des points entre de et a (un point faux après une pause n'y pèse pas). */
export function altitudeSur(t: number[], alt: (number | null)[], de: number, a: number): number | null {
  const v = points(t, alt).filter(([s]) => s >= de && s <= a).map((p) => p[1]);
  return v.length ? mediane(v) : altitudeA(t, alt, (de + a) / 2);
}

/** D- d'un tour (m), arrondie ; null sans D+ ou sans altitude. */
export function dMoinsTour(
  tour: { debut_s: number | null; duree_s: number | null; d_plus: number | null; distance_m?: number | null },
  t: number[] | null | undefined, alt: (number | null)[] | null | undefined,
): number | null {
  if (tour.d_plus == null || tour.debut_s == null || tour.duree_s == null || !t?.length || !alt?.length) return null;
  const fin = tour.debut_s + tour.duree_s, bord = Math.min(60, tour.duree_s / 2);
  const a0 = altitudeSur(t, alt, tour.debut_s, tour.debut_s + bord), a1 = altitudeSur(t, alt, fin - bord, fin);
  if (a0 == null || a1 == null) return null;
  if (tour.distance_m != null && Math.abs(a1 - a0) > PENTE_MAX * Math.max(Number(tour.distance_m), 1)) return null;
  return Math.max(0, Math.round(Number(tour.d_plus) - (a1 - a0)));
}
