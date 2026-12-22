// ─────────────────────────────────────────────────────────────────────────
// Le bilan d'une séance salle en mots simples (15/12/2026, Martin : « je suis nul
// à la salle, faut reformuler la séance et les progressions »). « La dose du jour » :
// ce que le coach a prévu (sessions.planned_inter) contre ce qui a été fait
// (sessions.salle.series), machine par machine, à quoi ça sert pour courir.
// Comparaison avec la DERNIÈRE séance sur la même machine seulement (jamais aux
// autres, pas de record) ; une baisse ne se commente pas.
// Copie identique de l'app (App-Coach lib/salle-bilan.ts).
// ─────────────────────────────────────────────────────────────────────────
import { lireSeanceSalle, sansAccent } from "./salle";

type Serie = { mouvement?: string; nom?: string; kg: number; reps: number; kgPrevu?: number | null; ajout?: boolean };
export type SeanceAvant = { date: string; series: Serie[] };
export type Sens = "monte" | "pareil" | "baisse" | "premiere";
/** Un carré de la dose : la série prévue faite, une série pour monter en charge, une en plus, une pas faite. */
export type Carre = "fait" | "montee" | "plus" | "vide";

export type LigneBilan = {
  cle: string;
  nom: string;
  /** La charge la plus lourde de la séance sur cette machine. */
  kg: number;
  series: Serie[];
  /** Ce que le coach a prévu (null : machine faite hors du plan). */
  prevu: { series: number; reps: number; parJambe: boolean } | null;
  /** Les séries qui comptent dans la dose (les essais de charge remplacent des séries). */
  faites: number;
  carres: Carre[];
  /** Exercice nouveau : les essais de charge, en escalier (kg dans l'ordre). */
  essais: number[];
  /** « Monté de 85 à 90 kg en cours de route » : la première charge de travail, si plus légère. */
  departKg: number | null;
  avant: { date: string; kg: number } | null;
  sens: Sens;
  /** Machine ajoutée par l'athlète en cours de séance (18/12/2026) : hors de la dose du coach. */
  ajout: boolean;
};

export type Bilan = {
  lignes: LigneBilan[];
  /** null : pas de séance écrite lisible, donc pas de dose à comparer. */
  dose: { faites: number; prevues: number; verdict: string; detail: string } | null;
  /** « Des jambes plus fortes, c'est moins d'effort à chaque foulée. » */
  but: string | null;
};

const cleDe = (s: Serie) => s.mouvement || s.nom || "?";
const valides = (l: unknown): Serie[] => (Array.isArray(l) ? l.filter((s: any) => s && s.kg >= 0 && s.reps > 0) : []);
const mots = (t: string) => new Set(sansAccent(t).split(/[^a-z0-9]+/).filter((m) => m.length >= 4));

/** Le poids d'une voiture, pour donner une image du total soulevé. */
const VOITURE_KG = 1200;

/** « 6 250 kg soulevés en tout, soit environ 5 voitures » : null sous une voiture. */
export function voitures(tonnage: number): number | null {
  const n = Math.round(tonnage / VOITURE_KG);
  return n >= 1 ? n : null;
}

/** « 2026-12-09 » → « 9/12 ». */
export const jourCourt = (d: string) => { const [, m, j] = d.split("-"); return `${Number(j)}/${Number(m)}`; };

/**
 * Ce que chaque muscle apporte en course, à vélo et dans l'eau (phrases validées par Martin le
 * 15/12/2026 : « on court, on fait du vélo, on nage »). Une ligne s'affiche si une de ses zones a travaillé.
 */
export const POUR_SPORTS: { zones: string[]; nom: string; role: string }[] = [
  { zones: ["fessiers"], nom: "Fessiers", role: "ils poussent, en courant comme en pédalant" },
  { zones: ["ischios"], nom: "Arrière des cuisses", role: "il ramène la jambe en courant, et remonte la pédale" },
  { zones: ["quadriceps"], nom: "Avant des cuisses", role: "il appuie sur la pédale et tient en descente" },
  { zones: ["mollets"], nom: "Mollets", role: "ils font rebondir le pied et finissent le coup de pédale" },
  { zones: ["dos", "epaules"], nom: "Dos et épaules", role: "ils tirent l'eau en nageant" },
  { zones: ["abdos", "obliques"], nom: "Ventre et côtés", role: "ils gardent le buste droit en course, sur le vélo et dans l'eau" },
  { zones: ["lombaires"], nom: "Bas du dos", role: "il tient la posture quand la sortie est longue" },
];

/** Les lignes « Pour tes sports » des zones travaillées, les plus travaillées d'abord. */
export function pourSports(niveaux: Record<string, number>): { nom: string; role: string; niveau: number }[] {
  return POUR_SPORTS.map((l) => ({ nom: l.nom, role: l.role, niveau: Math.max(0, ...l.zones.map((z) => niveaux[z] ?? 0)) }))
    .filter((l) => l.niveau > 0).sort((a, b) => b.niveau - a.niveau);
}

/** Une série d'essai de charge : écrite sans charge prévue (le petit test d'un exercice nouveau). */
const estEssai = (s: Serie) => s.kgPrevu === null;

/**
 * Le bilan. `idDe` rend l'identifiant du mouvement d'après l'intitulé du coach (app : mouvementPour,
 * site : resoudreLabel) ; à défaut, on rapproche par les mots des noms.
 * `avant` : les séances salle d'avant, de la plus récente à la plus ancienne.
 */
export function bilanSalle(series: unknown, avant: SeanceAvant[], plan?: string | null, titre?: string | null,
  idDe?: (nom: string) => string | null | undefined): Bilan {
  const lignes: LigneBilan[] = [];
  for (const s of valides(series)) {
    const cle = cleDe(s);
    let l = lignes.find((x) => x.cle === cle);
    if (!l) { l = { cle, nom: s.nom || s.mouvement || "Exercice", kg: 0, series: [], prevu: null, faites: 0, carres: [], essais: [], departKg: null, avant: null, sens: "premiere", ajout: s.ajout === true }; lignes.push(l); }
    l.series.push(s);
    if (s.ajout !== true) l.ajout = false;
    l.kg = Math.max(l.kg, s.kg);
  }

  // Le plan du coach, rapproché des machines faites.
  const exos = lireSeanceSalle(plan);
  // Une machine ajoutée par l'athlète ne prend jamais la place d'une machine du plan (18/12/2026).
  const prises = new Set<string>();
  const libre = (x: LigneBilan) => !prises.has(x.cle) && !x.ajout;
  const ordre: LigneBilan[] = [];
  for (const ex of exos) {
    const id = idDe?.(ex.nom) ?? null;
    let l = id ? lignes.find((x) => x.cle === id && libre(x)) : undefined;
    if (!l) {
      const m = mots(ex.nom);
      let mieux = 0;
      for (const x of lignes) {
        if (!libre(x)) continue;
        const n = [...mots(`${x.nom} ${x.cle.replace(/-/g, " ")}`)].filter((w) => m.has(w)).length;
        if (n > mieux) { mieux = n; l = x; }
      }
    }
    const prevu = { series: ex.series, reps: ex.reps, parJambe: ex.parJambe };
    if (l) { prises.add(l.cle); l.prevu = prevu; ordre.push(l); }
    else ordre.push({ cle: `pas-fait-${ordre.length}`, nom: ex.nom, kg: 0, series: [], prevu, faites: 0, carres: Array(ex.series).fill("vide"), essais: [], departKg: null, avant: null, sens: "premiere", ajout: false });
  }
  // Les machines faites hors du plan, à la fin, dans l'ordre où elles ont été faites.
  for (const l of lignes) if (!prises.has(l.cle)) ordre.push(l);

  for (const l of ordre) {
    if (!l.series.length) continue;
    const essais = l.series.filter(estEssai);
    const travail = l.series.filter((s) => !estEssai(s));
    l.essais = essais.map((s) => s.kg);
    // Les premières séries nettement plus légères que la charge du jour : c'était pour monter.
    const lourd = Math.max(0, ...travail.map((s) => s.kg));
    // 21/12/2026 : une série à la charge proposée par l'app (ou presque) est une vraie série, même si
    // on a monté ensuite ; une montée est nettement plus légère (moins de 80 % de la charge du jour).
    // Exercice nouveau : la montée qui suit les essais reste dans l'escalier (voir plus bas).
    const pourMonter = (s: Serie) => essais.length > 0 ? s.kg < lourd * 0.9
      : s.kg < lourd * 0.8 && !(s.kgPrevu != null && s.kgPrevu > 0 && s.kg >= s.kgPrevu * 0.9);
    let k = 0;
    while (k < travail.length - 1 && pourMonter(travail[k])) k++;
    // Exercice nouveau : la montée qui suit les essais fait partie du même escalier.
    if (essais.length && k) { l.essais.push(...travail.slice(0, k).map((s) => s.kg)); }
    const montees = essais.length ? 0 : k;
    const prevues = l.prevu?.series ?? 0;
    // Les essais remplacent des séries (15/12/2026, Martin : « pour pas doubler et blesser »).
    const parEssais = Math.min(prevues, essais.length);
    const dose = travail.length - k;
    l.faites = Math.min(prevues, parEssais + dose);
    const plus = Math.max(0, parEssais + dose - prevues);
    l.carres = [
      ...Array(montees).fill("montee"),
      ...Array(l.faites).fill("fait"),
      ...Array(plus).fill("plus"),
      ...Array(Math.max(0, prevues - l.faites)).fill("vide"),
    ];
    // Exercice nouveau : la charge trouvée est celle du travail, pas celle d'un essai trop lourd.
    if (essais.length && travail.length) l.kg = Math.max(...travail.map((s) => s.kg));
    const premiere = travail[k]?.kg;
    l.departKg = premiere != null && premiere < lourd ? premiere : null;
    for (const a of avant) {
      const ss = valides(a.series).filter((s) => cleDe(s) === l.cle);
      if (!ss.length) continue;
      const kg = Math.max(...ss.map((s) => s.kg));
      l.avant = { date: a.date, kg };
      l.sens = l.kg > kg ? "monte" : l.kg === kg ? "pareil" : "baisse";
      break;
    }
  }

  let dose: Bilan["dose"] = null;
  if (exos.length) {
    const prevues = exos.reduce((a, e) => a + e.series, 0);
    const faites = ordre.reduce((a, l) => a + (l.prevu ? l.faites : 0), 0);
    const entieres = ordre.filter((l) => l.prevu && l.faites >= l.prevu.series).length;
    const restees = ordre.filter((l) => l.prevu && l.faites === 0).length;
    const verdict = faites >= prevues ? "Toute la dose est faite"
      : faites / prevues >= 0.6 ? "Le gros est fait"
      : faites > 0 ? "Une partie est faite" : "Pas encore commencé";
    const m = (n: number) => `${n} machine${n > 1 ? "s" : ""}`;
    const detail = faites >= prevues ? "Chaque machine a eu toutes ses séries."
      : [entieres ? `${m(entieres)} faite${entieres > 1 ? "s" : ""} en entier.` : "", restees ? `${m(restees)} restée${restees > 1 ? "s" : ""} de côté.` : ""].filter(Boolean).join(" ") || "Des séries manquent ici et là.";
    dose = { faites, prevues, verdict, detail };
  }

  // À quoi ça sert : seulement pour une séance de force (peu de répétitions, lourd).
  const repsMoy = exos.length ? exos.reduce((a, e) => a + e.reps, 0) / exos.length : null;
  const t = sansAccent(`${titre ?? ""} ${plan ?? ""}`);
  const force = /\bforce\b/.test(t) || (repsMoy != null && repsMoy <= 6);
  const but = force ? (/jambe|cuisse|fessier|mollet/.test(t) ? "Des jambes plus fortes, c'est moins d'effort à chaque foulée et à chaque coup de pédale." : "Plus de force, c'est moins d'effort à chaque foulée et à chaque coup de pédale.") : null;

  return { lignes: ordre, dose, but };
}

/** Ce que la page montre en haut (22/12/2026) : une phrase, et les chiffres des vignettes. */
export function resumeSalle(b: Bilan, series: Serie[], salle: any): { titre: string; minutes: number | null; tonnage: number; souleve: string; charges: number[]; fcMoy: number | null; fc: number[] | null; hausses: number; compares: number } {
  const n = b.lignes.filter((l) => l.series.length).length;
  const titre = b.dose ? `${b.dose.faites} série${b.dose.faites > 1 ? "s" : ""} sur ${b.dose.prevues}${b.dose.faites >= b.dose.prevues ? ", tout est fait" : ""}`
    : `${series.length} série${series.length > 1 ? "s" : ""}, ${n} machine${n > 1 ? "s" : ""}`;
  const tonnage = Number.isFinite(salle?.tonnage) ? Number(salle.tonnage) : Math.round(series.reduce((a, s) => a + s.kg * s.reps, 0));
  const vus = b.lignes.filter((l) => l.series.length && l.avant && l.kg > 0);
  return {
    titre, tonnage,
    minutes: salle?.debut > 0 && salle?.fin > salle?.debut ? Math.round((salle.fin - salle.debut) / 60000) : null,
    souleve: tonnage >= 1000 ? `${(Math.round(tonnage / 100) / 10).toString().replace(".", ",")} t` : `${Math.round(tonnage)} kg`,
    charges: series.map((s) => s.kg * s.reps),
    fcMoy: salle?.fcMoy > 0 ? Math.round(salle.fcMoy) : null,
    fc: Array.isArray(salle?.fc) ? salle.fc.map((x: any) => Number(Array.isArray(x) ? x[1] : x?.bpm ?? x) || 0) : null,
    hausses: vus.filter((l) => l.sens === "monte").length, compares: vus.length,
  };
}
