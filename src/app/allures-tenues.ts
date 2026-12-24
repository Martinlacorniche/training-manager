// ─────────────────────────────────────────────────────────────────────────
// Allures tenues (19/12/2026) : chaque bloc de course qui a une allure écrite
// (« - Allure plaisir 2m 5:20/km-5:00/km Pace ») comparé à l'allure vraiment
// courue. Pour surveiller sans brider (Chloé, « allure plaisir » qui part vite).
// Les tours de la montre d'abord (un tour par étape quand la séance est guidée),
// sinon le temps écoulé depuis le départ. Pur, sans réseau.
// Fichier partagé app ↔ site : Site-Coach/src/app/allures-tenues.ts en est la
// copie — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────

export type Tour = { t: number; d: number; v?: number | null };
export type BlocAllure = {
  cible: [number, number] | null; // s/km : [vite, lent] ; null = étape sans allure écrite
  fait: number | null;            // s/km vraiment couru
  verdict: "oui" | "vite" | "lent" | null;
  debut: number; fin: number;     // secondes depuis le départ (tours de la montre, sinon le plan)
};
export type AlluresTenues = {
  blocs: BlocAllure[];            // seulement les étapes qui ont une allure écrite
  source: "tours" | "temps";
  vite: number; lent: number; tenus: number;
  phrase: string;
};

export const MARGE = 5;                   // s/km de tolérance de chaque côté de la plage
const DUREE = /^(?:(\d+)h)?(?:(\d+)m(?!tr))?(?:(\d+)s)?$/;
const DISTANCE = /^(\d+(?:[.,]\d+)?)(mtr|km)$/;
// « 5:20/km-5:00/km Pace » ou « 5:20-5:00/km Pace »
const PLAGE = /(\d{1,2}):(\d{2})(?:\s*\/km)?(?:\s*-\s*(\d{1,2}):(\d{2}))?\s*\/km\s*pace/i;

export const mmss = (s: number) => { const r = Math.round(s); return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`; };

type Etape = { secondes: number | null; metres: number | null; cible: [number, number] | null };

function lireEtape(ligne: string): Etape | null {
  let secondes: number | null = null, metres: number | null = null;
  for (const mot of ligne.split(/\s+/)) {
    const d = DUREE.exec(mot);
    if (d && (d[1] || d[2] || d[3])) { secondes = (Number(d[1] ?? 0) * 3600) + (Number(d[2] ?? 0) * 60) + Number(d[3] ?? 0); break; }
    const k = DISTANCE.exec(mot);
    if (k) { const x = Number(k[1].replace(",", ".")); metres = k[2] === "km" ? x * 1000 : x; break; }
  }
  if (secondes == null && metres == null) return null;
  const p = PLAGE.exec(ligne);
  let cible: [number, number] | null = null;
  if (p) {
    const a = Number(p[1]) * 60 + Number(p[2]);
    const b = p[3] ? Number(p[3]) * 60 + Number(p[4]) : a;
    cible = [Math.min(a, b), Math.max(a, b)];
  }
  return { secondes, metres, cible };
}

/** Les étapes du texte de séance, séries dépliées. Null si une ligne est illisible. */
export function etapesCourse(texte: string | null | undefined): Etape[] | null {
  if (!texte || !texte.trim()) return null;
  const out: Etape[] = [];
  let fois = 1, bloc: Etape[] = [];
  const fermer = () => { for (let i = 0; i < fois; i++) out.push(...bloc); bloc = []; fois = 1; };
  for (const brute of texte.split("\n")) {
    const l = brute.trim();
    if (!l) { fermer(); continue; }
    if (!l.startsWith("-")) { fermer(); const r = /(\d+)\s*[x×]\s*$/i.exec(l); fois = r ? Number(r[1]) : 1; continue; }
    const e = lireEtape(l.slice(1).trim());
    if (!e) return null;
    bloc.push(e);
  }
  fermer();
  return out.length ? out : null;
}

const juger = (fait: number | null, c: [number, number]): BlocAllure["verdict"] =>
  fait == null ? null : fait < c[0] - MARGE ? "vite" : fait > c[1] + MARGE ? "lent" : "oui";

/** Les tours collent-ils aux étapes ? (durée ou distance à ±15 %, 10 s / 30 m au moins) */
function toursAlignes(etapes: Etape[], tours: Tour[]): boolean {
  if (tours.length < etapes.length) return false;
  return etapes.every((e, i) => {
    const t = tours[i];
    if (e.secondes != null) return Math.abs(t.t - e.secondes) <= Math.max(10, e.secondes * 0.15);
    return Math.abs(t.d - e.metres!) <= Math.max(30, e.metres! * 0.15);
  });
}

export function alluresTenues({ workoutText, tours, t, v }: {
  workoutText?: string | null; tours?: Tour[] | null; t?: number[] | null; v?: number[] | null;
}): AlluresTenues | null {
  const etapes = etapesCourse(workoutText);
  if (!etapes || !etapes.some((e) => e.cible)) return null;
  let faits: (number | null)[] | null = null, source: AlluresTenues["source"] = "tours";
  if (tours && toursAlignes(etapes, tours)) {
    faits = etapes.map((_, i) => { const x = tours[i]; return x.d > 0 && x.t > 0 ? x.t / (x.d / 1000) : null; });
  } else if (t && v && t.length > 10 && v.length > 10 && etapes.every((e) => e.secondes != null)) {
    source = "temps";
    const t0 = t[0];
    let debut = 0;
    faits = etapes.map((e) => {
      const fin = debut + e.secondes!;
      const d0 = debut + Math.min(10, e.secondes! * 0.15);   // le temps de lancer l'allure
      let s = 0, n = 0;
      for (let i = 0; i < t.length && i < v.length; i++) {
        const x = t[i] - t0;
        if (x >= d0 && x < fin && v[i] > 0.5) { s += v[i]; n++; }
      }
      debut = fin;
      return n ? 1000 / (s / n) : null;
    });
  }
  if (!faits) return null;
  const blocs: BlocAllure[] = [];
  let x = 0;
  etapes.forEach((e, i) => {
    const debut = x;
    x += source === "tours" ? tours![i].t : e.secondes!;
    if (e.cible) blocs.push({ cible: e.cible, fait: faits![i], verdict: juger(faits![i], e.cible), debut, fin: x });
  });
  const jugés = blocs.filter((b) => b.verdict);
  if (!jugés.length) return null;
  const vite = jugés.filter((b) => b.verdict === "vite").length;
  const lent = jugés.filter((b) => b.verdict === "lent").length;
  const tenus = jugés.length - vite - lent;
  const n = jugés.length;
  // Une seule plage dans la séance : on la redit. Sinon « que prévu » suffit.
  const plages = new Set(jugés.map((b) => b.cible!.join("-")));
  const c = jugés[0].cible!;
  const pour = plages.size === 1 ? (c[0] === c[1] ? ` pour ${mmss(c[0])}` : ` pour ${mmss(c[0])} à ${mmss(c[1])}`) : " que prévu";
  const moy = (xs: BlocAllure[]) => mmss(xs.reduce((a, b) => a + b.fait!, 0) / xs.length);
  const sujet = (k: number) => k === n ? (n === 1 ? "Le bloc" : `Les ${n} blocs`) : `${k} bloc${k > 1 ? "s" : ""} sur ${n}`;
  let phrase: string;
  if (vite === 0 && lent === 0) phrase = `${sujet(n)} dans l'allure prévue.`;
  else {
    const sens = vite >= lent ? "vite" : "lent";
    const k = sens === "vite" ? vite : lent;
    const xs = jugés.filter((b) => b.verdict === sens);
    const mot = sens === "vite" ? "plus vite" : k > 1 ? "plus lents" : "plus lent";
    phrase = plages.size === 1 ? `${sujet(k)} ${mot} : ${moy(xs)} au km${pour}.` : `${sujet(k)} ${mot}${pour} : ${moy(xs)} au km.`;
  }
  return { blocs, source, vite, lent, tenus, phrase };
}
