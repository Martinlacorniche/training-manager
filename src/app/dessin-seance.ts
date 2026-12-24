// Fichier partagé app ↔ site : copie de App-Coach/lib/dessin-seance.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// Dessin d'une séance prévue : texte intervals.icu (sessions.workout_text)
// → parties à dessiner en blocs (largeur = durée, hauteur = effort).
// Fonction pure, sans IA. Un texte illisible rend [] : la fiche garde alors
// le texte seul. (lib/ht/seance.ts ignore les distances, d'où ce lecteur.)
// ─────────────────────────────────────────────────────────────────────────

export type Niveau = "tranquille" | "moyen" | "vite";   // 3 couleurs du dessin

// Échelle de mots, du plus doux au plus dur (même logique vélo, course, FC) :
// 0 très facile · 1 facile · 2 soutenu · 3 fort · 4 très fort · 5 dur · 6 à fond.
export type Degre = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const DEGRE_MOTS: Record<Degre, string> = { 0: "très facile", 1: "facile", 2: "soutenu", 3: "fort", 4: "très fort", 5: "dur", 6: "à fond" };
// Un pourcentage (puissance ou allure, moyenne de la plage) → un degré.
export const degreDe = (s: number): Degre => (s < 56 ? 0 : s < 76 ? 1 : s < 86 ? 2 : s < 95 ? 3 : s < 106 ? 4 : s < 121 ? 5 : 6);
const DEGRE_NIVEAU: Niveau[] = ["tranquille", "tranquille", "moyen", "moyen", "vite", "vite", "vite"];
// Sans pourcentage (allure seule, structure) : on ne sait que « doux / moyen / vite ».
const DEGRE_DE_NIVEAU: Record<Niveau, Degre> = { tranquille: 1, moyen: 2, vite: 3 };
// Hauteur 0-1 proportionnelle au pourcentage (jamais un palier fixe par série).
const hauteurDe = (s: number) => Math.round((0.2 + 0.8 * (Math.min(130, Math.max(50, s)) - 50) / 80) * 100) / 100;

export type EtapeDessin = {
  secondes: number;          // largeur du dessin (estimée si la ligne est une distance)
  dureeLue: boolean;         // false = distance : durée estimée
  metres: number | null;
  nom?: string;              // mots écrits avant la durée (« Allure plaisir 2m ») : dits à la place du mot d'effort
  allure: string | null;     // « 4:20/km » ou « 5:00-5:20/km »
  pct: [number, number] | null; // % de la puissance seuil (vélo), [bas, haut] ; une rampe ou une plage a deux bornes
  cadence: number | null;    // tours de pédale par minute si la ligne la donne
  niveau: Niveau;
  degre: Degre;              // le mot de l'effort (légende)
  watts: [number, number] | null; // watts absolus lus dans la ligne (« 60w », « ramp 30w-60w ») ; null sinon
  hauteur: number | null;    // 0-1 : hauteur proportionnelle aux watts (escalier), null = hauteur du niveau
};

/** Une partie de la séance : une étape seule, ou une série répétée (plusieurs étapes). */
export type PartieDessin = {
  libelle: string;           // « Échauffement », « Retour au calme », « Effort »…
  repetitions: number;
  etapes: EtapeDessin[];
  palier?: boolean;          // marche d'un escalier (test rampe) : étiquette en watts, pas de durée par marche
  suite?: string;            // sur la dernière marche : « +20 W chaque minute »
};

const MARCHES_MAX = 12;      // un escalier plus long est coupé après autant de marches

const DUREE = /^(?:(\d+)h)?(?:(\d+)m(?!tr))?(?:(\d+)s)?$/;
const DISTANCE = /^(\d+(?:[.,]\d+)?)(mtr|km)$/;
const ALLURE = /(\d{1,2}):(\d{2})\/km/;
const ALLURE_DEFAUT = 360;   // s/km quand une distance n'a aucune allure : 6:00/km

// « 5:20-5:00/km » : la première allure n'a pas son « /km », elle était oubliée (24/12/2026).
const allureComplete = (l: string) => l.replace(/(\d{1,2}:\d{2})(?=\s*-\s*\d{1,2}:\d{2}\s*\/km)/g, "$1/km");
const secondesAllure = (a: string) => { const m = ALLURE.exec(a); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

// Effort lu dans la ligne : % (puissance/seuil) ou zone ; null si rien de tel.
function scoreLigne(ligne: string): number | null {
  const l = ligne.toLowerCase();
  const p = /(\d+(?:\.\d+)?)%(?:\s*-\s*(\d+(?:\.\d+)?)%)?/.exec(l);
  if (p && !/pace|hr|lthr|mhr/.test(l.slice(p.index, p.index + p[0].length + 6))) {
    return p[2] ? (Number(p[1]) + Number(p[2])) / 2 : Number(p[1]);
  }
  const z = /\bz([1-7])\b/.exec(l);
  if (z) return [0, 55, 70, 83, 98, 110, 120, 130][Number(z[1])];
  return null;
}

// Puissance en % lue dans la ligne (« 62% », « 60-70% », « ramp 45%-60% ») ; jamais une allure ni une FC.
export function lirePct(ligne: string): [number, number] | null {
  const l = ligne.toLowerCase();
  const m = /(\d+(?:\.\d+)?)%?\s*-\s*(\d+(?:\.\d+)?)%|(\d+(?:\.\d+)?)%/.exec(l);
  if (!m || /pace|hr|lthr|mhr/.test(l.slice(m.index, m.index + m[0].length + 6))) return null;
  return m[3] != null ? [Number(m[3]), Number(m[3])] : [Number(m[1]), Number(m[2])];
}
// Watts absolus de la ligne (« 60w », « ramp 30w-60w ») ; null s'il y a un « % » ou rien.
export function lireWatts(ligne: string): [number, number] | null {
  const l = ligne.toLowerCase();
  if (l.includes("%")) return null;
  const m = /(\d+(?:\.\d+)?)\s*w(?:atts?)?\b(?:\s*-\s*(\d+(?:\.\d+)?)\s*w(?:atts?)?\b)?/.exec(l);
  return m ? [Number(m[1]), Number(m[2] ?? m[1])] : null;
}
const lireCadence = (ligne: string): number | null => { const m = /(\d{2,3})\s*rpm/i.exec(ligne); return m ? Number(m[1]) : null; };

/** Watts (arrondis à 5 W) pour une étape, sans « % » ni « FTP » ; null sans FTP ou sans pourcentage. */
export function wattsMots(pct: [number, number] | null, cadence: number | null, ftp: number | null | undefined): string | null {
  if (!pct || !ftp || ftp <= 0) return null;
  const w = (x: number) => Math.round((x * ftp) / 100 / 5) * 5;
  const [a, b] = [w(pct[0]), w(pct[1])];
  return `${a === b ? a : `${Math.min(a, b)}-${Math.max(a, b)}`} W${cadence ? ` · ${cadence} tr/min` : ""}`;
}
const niveauDe = (s: number): Niveau => DEGRE_NIVEAU[degreDe(s)];

type Brute = { section: string; fois: number; jeton: string; ligne: string };

function etapeDe(b: Brute): Omit<EtapeDessin, "niveau" | "degre" | "hauteur"> | null {
  const mots = b.ligne.replace(/^press\s+lap\s+/i, "").split(/\s+/);
  // La durée peut suivre un nom (« Côte 12s », « Allure plaisir 2m 5:20/km-5:00/km ») : 22/12/2026,
  // sans ça toute la séance restait en texte.
  const estMesure = (m: string) => { const x = m.toLowerCase(), d = DUREE.exec(x); return !!(d && (d[1] || d[2] || d[3])) || DISTANCE.test(x); };
  const rang = Math.max(0, mots.findIndex(estMesure));
  const jeton = (mots[rang] ?? "").toLowerCase();
  const nom = rang > 0 ? { nom: mots.slice(0, rang).join(" ").slice(0, 40) } : {};
  const allures = [...b.ligne.matchAll(new RegExp(ALLURE, "g"))].slice(0, 2).map((m) => `${Number(m[1])}:${m[2]}`)
    .sort((a, c) => secondesAllure(`${a}/km`)! - secondesAllure(`${c}/km`)!);
  const allure = allures.length ? `${[...new Set(allures)].join("-")}/km` : null;
  const pct = lirePct(b.ligne), cadence = lireCadence(b.ligne), watts = pct ? null : lireWatts(b.ligne);
  const d = DUREE.exec(jeton);
  if (d && (d[1] || d[2] || d[3])) {
    return { secondes: Number(d[1] ?? 0) * 3600 + Number(d[2] ?? 0) * 60 + Number(d[3] ?? 0), dureeLue: true, metres: null, ...nom, allure, pct, cadence, watts };
  }
  const k = DISTANCE.exec(jeton);
  if (k) {
    const km = Number(k[1].replace(",", ".")) / (k[2] === "mtr" ? 1000 : 1);
    const parKm = allure ? secondesAllure(allure)! : ALLURE_DEFAUT;
    return { secondes: Math.max(1, Math.round(km * parKm)), dureeLue: false, metres: Math.round(km * 1000), ...nom, allure, pct, cadence, watts };
  }
  return null;
}

export function lireDessin(texte: string | null | undefined, ftp?: number | null): PartieDessin[] {
  if (!texte || !texte.trim()) return [];
  // 1. Lignes → étapes brutes, regroupées par section (une ligne vide ferme la section).
  const sections: { titre: string; fois: number; lignes: Brute[] }[] = [];
  let cour: (typeof sections)[number] | null = null;
  for (const brute of texte.split("\n")) {
    const l = brute.trim();
    if (!l) { cour = null; continue; }
    if (!l.startsWith("-")) {
      const r = /(\d+)\s*[x×]\s*$/i.exec(l);
      cour = { titre: l, fois: r ? Number(r[1]) : 1, lignes: [] };
      sections.push(cour);
      continue;
    }
    if (!cour) { cour = { titre: "", fois: 1, lignes: [] }; sections.push(cour); }
    cour.lignes.push({ section: cour.titre, fois: cour.fois, jeton: "", ligne: allureComplete(l.slice(1).trim()) });
  }
  const pleines = sections.filter((s) => s.lignes.length);
  if (!pleines.length) return [];

  // Allure la plus rapide du texte, pour situer une étape sans pourcentage.
  const toutes = pleines.flatMap((s) => s.lignes.map((b) => ALLURE.exec(b.ligne) ? secondesAllure(b.ligne) : null)).filter((x): x is number => x != null);
  const rapide = toutes.length ? Math.min(...toutes) : null;

  const parties: PartieDessin[] = [];
  for (let i = 0; i < pleines.length; i++) {
    const s = pleines[i];
    const t = s.titre.toLowerCase();
    const echauf = /warm|échauff|echauff/.test(t) || (i === 0 && pleines.length > 1 && s.fois === 1 && !t);
    const calme = /cool|retour|calme/.test(t);
    const lus = s.lignes.map((b) => ({ b, e: etapeDe(b), sc: scoreLigne(b.ligne), al: ALLURE.exec(b.ligne) ? secondesAllure(b.ligne) : null }));
    if (lus.some((x) => !x.e)) return [];            // une ligne illisible : on ne dessine pas de travers
    const serie = s.fois > 1 && lus.length >= 1;
    const niveaux: Niveau[] = lus.map((x) => {
      if (echauf || calme) return "tranquille";
      if (x.sc != null) return niveauDe(x.sc);
      return "moyen";
    });
    if (!echauf && !calme) {
      // Étapes sans pourcentage : par la structure et les allures.
      const ref = lus.map((x) => x.al).filter((a): a is number => a != null);
      const meilleur = ref.length ? Math.min(...ref) : null;
      lus.forEach((x, k) => {
        if (x.sc != null) return;
        if (serie) {
          if (lus.length === 1) niveaux[k] = "vite";
          else if (meilleur != null && x.al != null) niveaux[k] = x.al <= meilleur * 1.04 ? "vite" : "tranquille";
          else niveaux[k] = lus.some((y) => y.sc != null) || k === 0 ? "vite" : "tranquille";
        } else {
          niveaux[k] = x.al != null && rapide != null && x.al <= rapide * 1.04 ? "vite" : "moyen";
        }
      });
    }
    const libelle = echauf ? "Échauffement" : calme ? "Retour au calme" : "Effort";
    let etapes: EtapeDessin[] = lus.map((x, k) => {
      // Avec un pourcentage : le mot et la hauteur suivent le chiffre de CHAQUE étape.
      const degre = x.sc != null ? degreDe(x.sc) : DEGRE_DE_NIVEAU[niveaux[k]];
      return { ...x.e!, niveau: niveaux[k], degre, hauteur: x.sc != null ? hauteurDe(x.sc) : null };
    });
    // Test en escalier (rampe) : watts qui montent de marche en marche, trop longs pour tout dessiner.
    const escalier = !serie && !echauf && !calme && etapes.length > MARCHES_MAX + 2 && etapes.every((e) => e.watts && e.watts[0] === e.watts[1])
      && etapes.every((e, k) => k === 0 || e.watts![0] > etapes[k - 1].watts![0]);
    let suite: string | undefined;
    if (escalier) {
      const pas = etapes[1].watts![0] - etapes[0].watts![0], sec = etapes[0].secondes;
      suite = `+${pas} W ${sec === 60 ? "chaque minute" : sec % 60 === 0 ? `toutes les ${sec / 60} min` : `toutes les ${sec} s`}`;
      etapes = etapes.slice(0, MARCHES_MAX);
    }
    if (escalier) etapes.forEach((e, k) => parties.push({ libelle, repetitions: 1, etapes: [e], palier: true, ...(k === etapes.length - 1 ? { suite } : {}) }));
    else if (serie) parties.push({ libelle, repetitions: s.fois, etapes });
    else etapes.forEach((e) => parties.push({ libelle, repetitions: 1, etapes: [e] }));
  }
  if (parties.length < 2) return [];
  // Watts absolus : hauteur proportionnelle aux watts ; avec la FTP, le niveau suit le pourcentage.
  const avecW = parties.flatMap((p) => p.etapes).filter((e) => e.watts);
  const maxW = Math.max(0, ...avecW.map((e) => Math.max(e.watts![0], e.watts![1])));
  for (const e of avecW) {
    const moy = (e.watts![0] + e.watts![1]) / 2;
    e.hauteur = Math.round((0.12 + 0.88 * moy / maxW) * 100) / 100;
    if (ftp && ftp > 0) {
      e.pct = [Math.round(e.watts![0] / ftp * 100), Math.round(e.watts![1] / ftp * 100)];
      e.degre = degreDe((e.pct[0] + e.pct[1]) / 2);
      if (e.niveau !== "tranquille" || e.hauteur < 0.5) e.niveau = niveauDe((e.pct[0] + e.pct[1]) / 2);
    } else {
      if (e.niveau !== "tranquille") e.niveau = e.hauteur < 0.5 ? "tranquille" : e.hauteur < 0.8 ? "moyen" : "vite";
      e.degre = DEGRE_DE_NIVEAU[e.niveau];
    }
  }
  return parties;
};

// ─── Mots simples ───

export function dureeMots(s: number): string {
  s = Math.round(s);
  if (s >= 3600) { const m = Math.round((s % 3600) / 60); return m ? `${Math.floor(s / 3600)} h ${String(m).padStart(2, "0")}` : `${s / 3600} h`; }
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60), r = s % 60;
  return r ? `${m} min ${String(r).padStart(2, "0")}` : `${m} min`;
}
const metresMots = (m: number) => (m >= 2000 && m % 1000 === 0 ? `${m / 1000} km` : `${m} m`);
export const effortMots = (e: EtapeDessin) => (e.metres != null ? metresMots(e.metres) : dureeMots(e.secondes));
const motDe = (e: EtapeDessin) => e.nom ? e.nom.charAt(0).toLowerCase() + e.nom.slice(1) : DEGRE_MOTS[e.degre];
const plusDur = (es: EtapeDessin[]) => es.reduce((m, e) => (e.degre > m.degre ? e : m), es[0]);

export type LigneLegende = { niveau: Niveau; texte: string; valeur: string | null; petit: boolean };

type Bloc = { etapes: EtapeDessin[]; fois: number };
const memeEtape = (a: EtapeDessin, b: EtapeDessin) => a.secondes === b.secondes && a.degre === b.degre && a.metres === b.metres && a.nom === b.nom;
/** Regroupe les motifs qui se répètent à la suite (A B A B A B C → [A B]×3, C). */
export function regrouper(etapes: EtapeDessin[]): Bloc[] {
  const out: Bloc[] = [];
  let i = 0;
  while (i < etapes.length) {
    let meilleur: Bloc = { etapes: [etapes[i]], fois: 1 };
    for (let p = 1; i + 2 * p <= etapes.length; p++) {
      let k = 1;
      while (i + (k + 1) * p <= etapes.length && Array.from({ length: p }).every((_, j) => memeEtape(etapes[i + j], etapes[i + k * p + j]))) k++;
      if (k >= 2 && p * k > meilleur.etapes.length * meilleur.fois) meilleur = { etapes: etapes.slice(i, i + p), fois: k };
    }
    out.push(meilleur);
    i += meilleur.etapes.length * meilleur.fois;
  }
  return out;
}

/** La légende : une ligne par partie, en mots simples. */
export function legende(parties: PartieDessin[], ftp?: number | null): LigneLegende[] {
  const W = (e: EtapeDessin) => wattsMots(e.pct, e.cadence, ftp);
  const out: LigneLegende[] = [];
  const nW = (n: number) => `${Math.round(n)} W`;
  const sansFtp = !ftp || ftp <= 0;
  let escalierVu = false;
  for (const p of parties) {
    if (p.palier) {
      const marches = parties.filter((q) => q.palier);
      if (!escalierVu) {
        escalierVu = true;
        const [a, z] = [marches[0].etapes[0].watts![0], marches[marches.length - 1].etapes[0].watts![1]];
        out.push({ niveau: "moyen", texte: `Escalier : ${dureeMots(p.etapes[0].secondes)} par marche`, valeur: `${nW(a)} → ${nW(z)}`, petit: false });
      }
      if (p.suite) out.push({ niveau: "vite", texte: `… ${p.suite}, jusqu'à ce que tu ne suives plus`, valeur: null, petit: true });
      continue;
    }
    if (p.repetitions === 1 && p.etapes[0].watts && sansFtp) {
      const e = p.etapes[0], [a, b] = e.watts!;
      const w = a === b ? nW(a) : `${nW(Math.min(a, b))} → ${nW(Math.max(a, b))}`;
      const cad = e.cadence ? ` · ${e.cadence} tr/min` : "";
      out.push(p.libelle === "Effort"
        ? { niveau: e.niveau, texte: `${dureeMots(e.secondes)} à ${w}${cad}`, valeur: null, petit: false }
        : { niveau: e.niveau, texte: p.libelle, valeur: `${dureeMots(e.secondes)} · ${w}${cad}`, petit: false });
      continue;
    }
    if (p.repetitions === 1) {
      const e = p.etapes[0];
      const nom = p.libelle === "Effort" ? `${e.metres != null ? effortMots(e) : "Effort"} ${motDe(e)}` : p.libelle;
      const base = p.libelle === "Effort" ? (e.allure ?? (e.metres == null ? dureeMots(e.secondes) : null)) : dureeMots(e.secondes);
      const w = W(e);
      out.push({ niveau: e.niveau, texte: nom, valeur: w ? (base && !e.allure ? `${base} · ${w}` : (e.allure ?? w)) : base, petit: false });
      continue;
    }
    const blocs = regrouper(p.etapes);
    if (p.etapes.length <= 2 && blocs.every((b) => b.fois === 1)) {
      // Série simple : l'effort, puis (s'il y en a un) le repos entre chaque.
      const [a, ...reste] = p.etapes;
      out.push({ niveau: a.niveau, texte: `${p.repetitions} fois ${effortMots(a)} ${motDe(a)}`, valeur: a.allure ?? W(a), petit: false });
      reste.forEach((e) => out.push({
        niveau: e.niveau, petit: true, valeur: e.allure ?? W(e),
        texte: reste.length === 1 ? `${effortMots(e)} ${motDe(e)} entre chaque` : `Puis ${effortMots(e)} ${motDe(e)}`,
      }));
      continue;
    }
    // Série à plusieurs étapes : un titre, puis une ligne par motif (le motif répété est dit une seule fois).
    out.push({ niveau: plusDur(p.etapes).niveau, texte: `${p.repetitions} fois cette série`, valeur: null, petit: false });
    blocs.forEach((b, k) => {
      const mots = b.etapes.map((e) => `${effortMots(e)} ${motDe(e)}`).join(" puis ");
      const vals = b.etapes.map((e) => wattsMots(e.pct, null, ftp)).filter((v): v is string => !!v).map((v) => v.replace(" W", ""));
      out.push({
        niveau: plusDur(b.etapes).niveau, petit: true,
        texte: b.fois > 1 ? `${b.fois} fois de suite : ${mots}` : `${k ? "Puis " : ""}${mots}`,
        valeur: vals.length ? `${vals.join(" · ")} W` : null,
      });
    });
  }
  return out;
}
