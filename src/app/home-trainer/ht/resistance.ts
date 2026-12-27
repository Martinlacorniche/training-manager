// Copie de App-Coach/lib/ht/resistance.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// La résistance à vélo (27/12/2026, protocole validé par Martin) : ce qu'il reste après 2 h.
// Le même bloc de 10 min, aux MÊMES watts, au début puis après 2 h : on compare le cœur.
// Pourquoi un bloc imposé : sur 14 longues sorties libres (Martin, Chloé), la dérive relue
// après coup avait une erreur de ±3 à ±20 battements par heure. Illisible.
//
// Aucun marquage : une séance contient la mesure quand son workout_text porte deux étapes de
// 10 min en watts fixes identiques (« - 10m 185w »), à 75 min d'écart au moins.
// Copie exacte dans supabase/functions/_shared/resistance.ts (un test vérifie). Fonctions pures.
// ─────────────────────────────────────────────────────────────────────────

export type Blocs = { watts: number; debut1: number; debut2: number };
const BLOC = 600, ECART_MIN = 75 * 60, CALAGE = 180;

const secondes = (j: string): number | null => {
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i.exec(j);
  return m && (m[1] || m[2] || m[3]) ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : null;
};

/** Les deux blocs identiques prévus dans la séance (secondes depuis le départ), ou null. */
export function blocsPrevus(texte: string | null | undefined): Blocs | null {
  const etapes: { s: number; w: number | null }[] = [];
  let fois = 1, groupe: { s: number; w: number | null }[] = [];
  const fermer = () => { for (let i = 0; i < Math.min(fois, 100); i++) etapes.push(...groupe); groupe = []; fois = 1; };
  for (const brute of String(texte ?? "").split("\n")) {
    const l = brute.trim();
    if (!l) continue;
    if (!l.startsWith("-")) { fermer(); fois = Number(/(\d+)\s*[x×]\s*$/i.exec(l)?.[1] ?? 1); continue; }
    const j = l.slice(1).trim().split(/\s+/);
    const s = j.map(secondes).find((x) => x != null);
    if (s == null) return null;   // une étape sans durée : on ne sait plus où on en est
    const w = /\bramp\b/i.test(l) ? null : j.map((x) => /^(\d{2,3})w$/i.exec(x)?.[1]).find(Boolean);
    groupe.push({ s, w: w ? Number(w) : null });
  }
  fermer();
  let t = 0; const blocs: { d: number; w: number }[] = [];
  for (const e of etapes) { if (e.w && e.s === BLOC) blocs.push({ d: t, w: e.w }); t += e.s; }
  const a = blocs[0], b = blocs.filter((x) => x.w === a?.w && x.d - a.d >= ECART_MIN).at(-1);
  return a && b ? { watts: a.w, debut1: a.d, debut2: b.d } : null;
}

export type Mesure = {
  valide: boolean; raison: string | null; derive: number | null;
  w1: number | null; w2: number | null; fc1: number | null; fc2: number | null; debut1: number | null; debut2: number | null;
};

type Courbes = { t: number[]; watts: (number | null)[]; hr: (number | null)[] };

// Le bloc réellement fait : la fenêtre de 10 min la plus proche des watts demandés (on part parfois plus tôt ou plus tard).
function trouver(c: Courbes, watts: number, du: number, au: number): { d: number; ecart: number; w: number; fc: number | null } | null {
  const n = Math.min(c.t.length, c.watts.length, c.hr.length);
  let mieux: { d: number; ecart: number } | null = null;
  for (let d = Math.max(0, du); d <= au; d += 30) {
    let k = 0, ecart = 0;
    for (let i = 0; i < n; i++) if (c.t[i] >= d && c.t[i] < d + BLOC) { k++; ecart += Math.abs((c.watts[i] ?? 0) - watts); }
    if (k >= 6 && (!mieux || ecart / k < mieux.ecart)) mieux = { d, ecart: ecart / k };
  }
  if (!mieux) return null;
  const d = mieux.d, w: number[] = [], fc: number[] = [];
  // Le cœur met ~3 min à se caler : on ne lit que la suite.
  for (let i = 0; i < n; i++) if (c.t[i] >= d + CALAGE && c.t[i] < d + BLOC) { w.push(c.watts[i] ?? 0); if (c.hr[i]) fc.push(c.hr[i]!); }
  const moy = (l: number[]) => l.reduce((a, x) => a + x, 0) / l.length;
  return { d, ecart: mieux.ecart, w: moy(w), fc: fc.length >= 4 ? moy(fc) : null };
}

/** Battements de plus au second bloc, à watts et chaleur égaux. chaleur : battements dus à la chaleur en plus au second bloc. */
export function lireResistance(c: Courbes, p: Blocs, chaleur = 0): Mesure {
  const vide: Mesure = { valide: false, raison: null, derive: null, w1: null, w2: null, fc1: null, fc2: null, debut1: null, debut2: null };
  const a = trouver(c, p.watts, p.debut1 - 720, p.debut1 + 1500);
  const b = a && trouver(c, p.watts, a.d + (p.debut2 - p.debut1) - 1200, a.d + (p.debut2 - p.debut1) + 2700);
  if (!a || !b) return { ...vide, raison: "un des deux blocs manque" };
  const m: Mesure = { ...vide, w1: a.w, w2: b.w, fc1: a.fc, fc2: b.fc, debut1: a.d, debut2: b.d };
  if ([a.w, b.w].some((w) => Math.abs(w - p.watts) > 0.1 * p.watts)) return { ...m, raison: "watts trop loin de la consigne" };
  // Une moyenne juste sur un terrain haché ne vaut rien : il faut avoir tenu les watts.
  if (Math.max(a.ecart, b.ecart) > 0.2 * p.watts) return { ...m, raison: "effort trop irrégulier" };
  if (Math.abs(a.w - b.w) > 0.08 * p.watts) return { ...m, raison: "les deux blocs n'ont pas les mêmes watts" };
  if (a.fc == null || b.fc == null) return { ...m, raison: "cœur non mesuré" };
  // Quelques watts d'écart : on ramène au même effort (Martin 0,3, Chloé 0,45 battement par watt).
  const parWatt = Math.min(0.5, Math.max(0.25, (a.fc - 60) / a.w));
  return { ...m, valide: true, derive: Math.round((b.fc - a.fc - parWatt * (b.w - a.w) - chaleur) * 10) / 10 };
}

export type Lecture = { derive: number; habitude: number | null; erreur: number; mesures: number; etat: "premiere" | "stable" | "mieux" | "moins" | "variable" };

/** La dernière mesure face aux précédentes (jours croissants, même milieu : dehors avec dehors). On n'annonce un
 *  changement que s'il dépasse l'erreur de mesure, tirée de ses propres répétitions. [CHOIX] 3 battements avant d'en avoir 3. */
export function lectureResistance(derives: number[]): Lecture | null {
  const d = derives.slice(-7), der = d.at(-1);
  if (der == null) return null;
  const avant = d.slice(0, -1);
  if (!avant.length) return { derive: der, habitude: null, erreur: 3, mesures: 1, etat: "premiere" };
  const moy = (l: number[]) => l.reduce((a, x) => a + x, 0) / l.length;
  let erreur = 3;
  if (d.length >= 3) { const e = d.slice(1).map((x, i) => x - d[i]), m = moy(e); erreur = Math.sqrt(e.reduce((a, x) => a + (x - m) ** 2, 0) / (e.length - 1)) / Math.SQRT2; }
  const habitude = moy(avant), ecart = der - habitude, seuil = Math.max(3, 1.65 * erreur * Math.sqrt(1 + 1 / avant.length));
  const etat = erreur > 6 ? "variable" : ecart <= -seuil ? "mieux" : ecart >= seuil ? "moins" : "stable";
  return { derive: der, habitude, erreur, mesures: d.length, etat };
}

/** Pour l'athlète : une phrase, puis la comparaison. */
export function phraseResistance(l: Lecture, soi = true): { titre: string; suite: string } {
  const n = Math.round(l.derive), coeur = soi ? "ton cœur" : "son cœur";
  return {
    titre: n < 2 ? `Après 2 h, ${coeur} ne monte pas` : `Après 2 h, ${coeur} monte de ${n} battements`,
    suite: l.etat === "premiere" ? "Première mesure" : l.etat === "variable" ? "Mesure trop changeante pour conclure"
      : `${l.etat === "mieux" ? "C'est mieux" : l.etat === "moins" ? "C'est moins bien" : "Stable"} (d'habitude ${Math.max(0, Math.round(l.habitude!))})`,
  };
}

// ─── Les trois chiffres du cycliste : app, site et connecteur lisent la même chose ───

export type Chiffre = { nom: "Croisière" | "Réserve" | "Résistance"; valeur: string; suite: string | null; ton: 1 | 0 | -1 };
export type JourVC = { jour: string; cs: number | string; reserve_j: number | string | null; erreur_pct?: number | string | null };

/** jours : puissance critique et réserve, dates croissantes ; derives : résistances lisibles faites dehors, dates croissantes. */
export function troisChiffres(jours: JourVC[], derives: number[], soi = true): Chiffre[] {
  const der = jours.at(-1), pre = jours[0], l: Chiffre[] = [];
  if (der && Number(der.cs) > 80 && der.reserve_j != null) {
    const mois = Math.round((Date.parse(der.jour) - Date.parse(pre.jour)) / (30.4 * 86_400_000));
    // Sous l'erreur de mesure, c'est du bruit : « Stable ».
    const suite = (a: number, b: number, seuil: number): Pick<Chiffre, "suite" | "ton"> => {
      if (mois < 1) return { suite: null, ton: 0 };
      const e = Math.round((a / b - 1) * 100);
      return e >= seuil ? { suite: `+${e} % en ${mois} mois`, ton: 1 } : e <= -seuil ? { suite: `−${-e} % en ${mois} mois`, ton: -1 } : { suite: `Stable en ${mois} mois`, ton: 0 };
    };
    const cs = Number(der.cs), j = Number(der.reserve_j);
    l.push({ nom: "Croisière", valeur: `${Math.round(cs)} W`, ...suite(cs, Number(pre.cs), Math.max(4, Math.ceil(Number(der.erreur_pct ?? 0)))) });
    const w = Math.round((cs * 1.25) / 5) * 5, s = Math.round(j / (w - cs) / 5) * 5;
    l.push({ nom: "Réserve", valeur: `${w} W pendant ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`, ...suite(j, Number(pre.reserve_j), 15) });
  }
  const r = lectureResistance(derives);
  if (r) { const p = phraseResistance(r, soi); l.push({ nom: "Résistance", valeur: p.titre, suite: p.suite, ton: r.etat === "mieux" ? 1 : r.etat === "moins" ? -1 : 0 }); }
  return l;
}
