// ─────────────────────────────────────────────────────────────────────────
// Home-trainer (30/10/2026) : une séance de vélo en étapes pilotables.
// Deux écritures d'entrée :
//   - le « workout language » d'intervals.icu, celui que portent les séances
//     du coach (sessions.workout_text) ;
//   - l'écriture courte pour les séances faites à la main :
//       10' 150W, 5x(4' 300W / 3' 150W), 10' 140W
// Les deux donnent la même liste d'étapes, qui se réécrit dans les deux sens
// (les blocs à boutons éditent les étapes, le texte suit).
// Copie de App-Coach/lib/ht/seance.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────

export type Cible =
  | { type: "w"; min: number; max: number }       // watts (une valeur : min = max)
  // cardio : l'app règle les watts pour y rester. Écrite en zone (« Z2 HR ») ou en % de FC max
  // (« 70-80% HR »), elle part avec min = max = 0 tant qu'on n'a pas les zones de l'athlète
  // (resoudreCoeur les convertit) ; « seuil » (LTHR) reste sans chiffres.
  | { type: "bpm"; min: number; max: number; zone?: [number, number]; pct?: [number, number]; ref?: "fcmax" | "seuil" }
  | { type: "libre" };                            // pas de cible : watts libres, réglables

export type Etape = {
  s: number;                 // durée en secondes
  cible: Cible;
  rampe?: { de: number; a: number };  // watts, de → à sur la durée de l'étape
  cadence?: number;          // tr/min conseillés
  lap?: boolean;             // se termine à l'appui sur « suivant » (durée = estimation)
};

// Un bloc répété garde sa structure pour l'affichage et la réécriture.
// sansFin : la dernière récup de la dernière série saute (31/10/2026, Martin :
// après un 30-30, enchaîner sur le retour au calme, pas sur 30 s de récup).
export type Bloc = { fois: number; etapes: Etape[]; sansFin?: boolean };

export const LIBRE_PCT = 0.55;          // watts d'une étape sans cible, en part de FTP
const ZONES: Record<string, number> = { z1: 0.5, z2: 0.65, z3: 0.83, z4: 0.98, z5: 1.13, z6: 1.3, z7: 1.6 };

/** Les cibles cœur écrites en zone ou en % de FC max, converties en bpm avec les zones de l'athlète
 *  (bornes basses des 5 zones, ex. [0, 112, 131, 150, 168]) ; la zone 5 monte jusqu'à la FC max
 *  (donnée, sinon zone 5 ÷ 0,9). Sans zones : elles restent sans chiffres. */
export function bpmDeZones(c: Extract<Cible, { type: "bpm" }>, zones: number[] | null | undefined, fcMax?: number | null): { min: number; max: number } | null {
  if (c.max > 0) return { min: c.min, max: c.max };
  const z = zones && zones.length === 5 ? zones : null;
  const fm = fcMax && fcMax > 100 ? fcMax : z ? Math.round(z[4] / 0.9) : null;
  if (c.zone) {
    if (!z || !fm) return null;
    const [de, a] = [Math.min(...c.zone), Math.max(...c.zone)].map((n) => Math.max(1, Math.min(5, n)));
    return { min: z[de - 1], max: a < 5 ? z[a] : fm };
  }
  if (c.pct && c.ref !== "seuil" && fm) return { min: Math.round(fm * c.pct[0] / 100), max: Math.round(fm * c.pct[1] / 100) };
  return null;
}
export function resoudreCoeur(blocs: Bloc[], zones: number[] | null | undefined, fcMax?: number | null): Bloc[] {
  if (!blocs.some((b) => b.etapes.some((e) => e.cible.type === "bpm" && e.cible.max === 0 && (e.cible.zone || e.cible.pct)))) return blocs;
  return blocs.map((b) => ({ ...b, etapes: b.etapes.map((e) => {
    if (e.cible.type !== "bpm" || e.cible.max > 0) return e;
    const r = bpmDeZones(e.cible, zones, fcMax);
    return r ? { ...e, cible: { ...e.cible, min: r.min, max: Math.max(r.max, r.min + 1) } } : e;
  }) }));
}
/** La cible cœur d'une étape en mots : « 130-145 bpm », ou « zone 2 » tant qu'elle n'a pas de chiffres. */
export function texteBpm(c: Extract<Cible, { type: "bpm" }>): string {
  if (c.max > 0) return c.min === c.max ? `${c.min} bpm` : `${c.min}-${c.max} bpm`;
  if (c.zone) return c.zone[0] === c.zone[1] ? `zone ${c.zone[0]}` : `zones ${c.zone[0]}-${c.zone[1]}`;
  if (c.pct) return `${c.pct[0] === c.pct[1] ? c.pct[0] : `${c.pct[0]}-${c.pct[1]}`} % ${c.ref === "seuil" ? "du seuil" : "FC max"}`;
  return "cœur";
}

export const aplatir = (blocs: Bloc[]): Etape[] => blocs.flatMap((b) => {
  const t = Array.from({ length: b.fois }, () => b.etapes).flat();
  return b.sansFin && b.etapes.length > 1 ? t.slice(0, -1) : t;
});
export const dureeTotale = (blocs: Bloc[]) => aplatir(blocs).reduce((a, e) => a + e.s, 0);

/** Watts visés à `t` secondes du début de l'étape (avant ajustement). */
export function wattsCibles(e: Etape, t: number, ftp: number): number {
  if (e.rampe) return Math.round(e.rampe.de + (e.rampe.a - e.rampe.de) * Math.min(1, t / Math.max(1, e.s)));
  if (e.cible.type === "w") return Math.round((e.cible.min + e.cible.max) / 2);
  return Math.round(ftp * LIBRE_PCT);
}

// ─── Lecture commune d'une cible ───

// « 4m », « 1m30s », « 1h10m » (icu) ; « 4' », « 1'30 », « 30" », « 30s », « 10min », « 1h », « 1h30 » (court).
export function lireDuree(j: string): number | null {
  const t = j.toLowerCase().replace(/’/g, "'").replace(/″|''/g, '"');
  let m = /^(?:(\d+)h)?(?:(\d+)(?:m(?!tr)|min|'))?(?:(\d+)(s|"|sec)?)?$/.exec(t);
  if (m && (m[1] || m[2] || m[3])) {
    // « 30 » tout seul n'est pas une durée ; « 1'30 » oui.
    if (!m[1] && !m[2] && !/s|"|sec$/.test(t)) return null;
    // « 1h30 » : après des heures, un nombre nu compte des minutes (11/11/2026 : il était lu 30 s).
    if (m[1] && !m[2] && m[3] && !m[4]) return Number(m[1]) * 3600 + Number(m[3]) * 60;
    return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  }
  m = /^(\d+(?:[.,]\d+)?)h$/.exec(t);
  if (m) return Math.round(Number(m[1].replace(",", ".")) * 3600);
  return null;
}

type Lu = { cible: Cible; rampe?: { de: number; a: number }; cadence?: number };

// Une valeur de puissance : « 250w », « 105% », « 55-65% », « 302w-342w », « z2 ».
function puissance(j: string, ftp: number): [number, number] | null {
  const t = j.toLowerCase();
  let m = /^(\d+(?:\.\d+)?)%?-(\d+(?:\.\d+)?)%$/.exec(t);
  if (m) return [ftp * Number(m[1]) / 100, ftp * Number(m[2]) / 100];
  m = /^(\d+(?:\.\d+)?)%(?:ftp)?$/.exec(t);
  if (m) return [ftp * Number(m[1]) / 100, ftp * Number(m[1]) / 100];
  m = /^(\d+)w?-(\d+)w$/.exec(t);
  if (m) return [Number(m[1]), Number(m[2])];
  m = /^(\d+)w$/.exec(t);
  if (m) return [Number(m[1]), Number(m[1])];
  if (ZONES[t]) return [ftp * ZONES[t], ftp * ZONES[t]];
  m = /^(z\d)-z?(\d)$/.exec(t);                       // « Z2-Z3 »
  if (m && ZONES[m[1]] && ZONES[`z${m[2]}`]) return [ftp * ZONES[m[1]], ftp * ZONES[`z${m[2]}`]];
  return null;
}

function lireCible(jetons: string[], ftp: number): Lu {
  let cible: Cible = { type: "libre" }, rampe: Lu["rampe"], cadence: number | undefined;
  for (let i = 0; i < jetons.length; i++) {
    const t = jetons[i].toLowerCase();
    // « 90rpm », « @90 », et une plage « 50-60rpm » / « @50-60 » (on vise le milieu)
    const cad = /^@?(\d{2,3})(?:-(\d{2,3}))?(?:rpm|tr\/?min)$/.exec(t) ?? /^@(\d{2,3})(?:-(\d{2,3}))?$/.exec(t);
    if (cad) { cadence = Math.round((Number(cad[1]) + Number(cad[2] ?? cad[1])) / 2); continue; }
    // intervals.icu : « Z2 HR », « Z1-Z2 HR », « 70-80% HR », « 75% LTHR » (le mot HR/LTHR est le jeton suivant)
    const suivant = (jetons[i + 1] ?? "").toLowerCase();
    if (suivant === "hr" || suivant === "lthr") {
      const z = /^z(\d)(?:-z?(\d))?$/.exec(t);
      const q = /^(\d{2,3})(?:-(\d{2,3}))?%$/.exec(t);
      if (z) { cible = { type: "bpm", min: 0, max: 0, zone: [Number(z[1]), Number(z[2] ?? z[1])] }; i++; continue; }
      if (q) { cible = { type: "bpm", min: 0, max: 0, pct: [Number(q[1]), Number(q[2] ?? q[1])], ref: suivant === "lthr" ? "seuil" : "fcmax" }; i++; continue; }
    }
    const bpm = /^(\d{2,3})(?:bpm)?-(\d{2,3})bpm$/.exec(t) ?? /^(\d{2,3})bpm$/.exec(t);
    if (bpm) { cible = { type: "bpm", min: Number(bpm[1]), max: Number(bpm[2] ?? bpm[1]) }; continue; }
    // Rampe : « ramp 50-75% » (icu), « 100>200w » (court)
    if (t === "ramp" && jetons[i + 1]) {
      const p = puissance(jetons[++i], ftp);
      if (p) rampe = { de: Math.round(p[0]), a: Math.round(p[1]) };
      continue;
    }
    const fl = /^(\d+(?:\.\d+)?)(%|w)?>(\d+(?:\.\d+)?)(%|w)$/.exec(t);
    if (fl) {
      const u = fl[2] ?? fl[4], k = (x: string) => (u === "%" ? ftp * Number(x) / 100 : Number(x));
      rampe = { de: Math.round(k(fl[1])), a: Math.round(k(fl[3])) };
      continue;
    }
    const p = puissance(t, ftp);
    if (p) cible = { type: "w", min: Math.round(p[0]), max: Math.round(p[1]) };
  }
  if (rampe) cible = { type: "w", min: Math.min(rampe.de, rampe.a), max: Math.max(rampe.de, rampe.a) };
  return { cible, rampe, cadence };
}

// ─── intervals.icu ───

export function depuisIcu(texte: string, ftp: number): Bloc[] {
  const blocs: Bloc[] = [];
  let courant: Bloc | null = null;
  for (const brute of texte.split("\n")) {
    const l = brute.trim();
    if (!l) { courant = null; continue; }
    if (!l.startsWith("-")) {
      const r = /(\d+)\s*[x×]\s*$/i.exec(l);
      courant = { fois: r ? Number(r[1]) : 1, etapes: [] };
      blocs.push(courant);
      continue;
    }
    let corps = l.slice(1).trim();
    const lap = /^press\s+lap\s+/i.test(corps);
    corps = corps.replace(/^press\s+lap\s+/i, "");
    const jetons = corps.split(/\s+/).filter(Boolean);
    // La durée peut suivre un nom (« Souple 10m 150w ») ; un chiffre nu n'en est pas une.
    const i = jetons.findIndex((j) => /^\d.*[hms'"]/i.test(j) && lireDuree(j) != null);
    if (i < 0) continue;                        // distance ou ligne illisible : ignorée
    const s = lireDuree(jetons[i])!;
    // « 55-65% » peut s'écrire « 55% - 65% », « 145 bpm » avec un espace : on recolle. Un
    // tiret suivi d'un mot (« 150w - souple ») n'est pas une fourchette.
    const reste = jetons.slice(i + 1).join(" ").replace(/([\d%wm])\s*-\s*(?=z?\d)/gi, "$1-").replace(/(\d)\s+(bpm|rpm)\b/gi, "$1$2").split(/\s+/).filter(Boolean);
    const e: Etape = { s, ...lireCible(reste, ftp), ...(lap ? { lap: true } : {}) };
    if (!courant) { courant = { fois: 1, etapes: [] }; blocs.push(courant); }
    courant.etapes.push(e);
  }
  return blocs.filter((b) => b.etapes.length);
}

const cibleIcu = (e: Etape) => {
  if (e.rampe) return `ramp ${e.rampe.de}w-${e.rampe.a}w`;
  if (e.cible.type === "w") return e.cible.min === e.cible.max ? `${e.cible.min}w` : `${e.cible.min}w-${e.cible.max}w`;
  if (e.cible.type === "bpm") {
    const c = e.cible;
    if (c.zone) return `Z${c.zone[0]}${c.zone[1] !== c.zone[0] ? `-Z${c.zone[1]}` : ""} HR`;
    if (c.pct) return `${c.pct[0]}${c.pct[1] !== c.pct[0] ? `-${c.pct[1]}` : ""}% ${c.ref === "seuil" ? "LTHR" : "HR"}`;
    return c.min === c.max ? `${c.min}bpm` : `${c.min}-${c.max}bpm`;
  }
  return "";
};
const dureeIcu = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return `${h ? `${h}h` : ""}${m ? `${m}m` : ""}${r ? `${r}s` : ""}` || "0s";
};

export function versIcu(blocs: Bloc[]): string {
  // « sans la dernière récup » n'existe pas chez intervals.icu : N-1 séries
  // complètes, puis la dernière sans sa récup.
  blocs = blocs.flatMap((b) => (b.sansFin && b.etapes.length > 1
    ? [...(b.fois > 1 ? [{ fois: b.fois - 1, etapes: b.etapes }] : []), { fois: 1, etapes: b.etapes.slice(0, -1) }]
    : [b]));
  return blocs.map((b, i) => [
    b.fois > 1 ? `Main Set ${b.fois}x` : (i === 0 ? "Warmup" : i === blocs.length - 1 && blocs.length > 1 ? "Cooldown" : "Main Set"),
    ...b.etapes.map((e) => `- ${e.lap ? "Press lap " : ""}${[dureeIcu(e.s), cibleIcu(e), e.cadence ? `${e.cadence}rpm` : ""].filter(Boolean).join(" ")}`),
  ].join("\n")).join("\n\n");
}

// ─── Écriture courte ───

const dureeCourte = (s: number) => {
  if (s % 3600 === 0) return `${s / 3600}h`;
  if (s < 60) return `${s}"`;
  const m = Math.floor(s / 60), r = s % 60;
  return r ? `${m}'${String(r).padStart(2, "0")}` : `${m}'`;
};
function etapeCourte(e: Etape): string {
  const c = e.rampe ? `${e.rampe.de}>${e.rampe.a}W`
    : e.cible.type === "w" ? (e.cible.min === e.cible.max ? `${e.cible.min}W` : `${e.cible.min}-${e.cible.max}W`)
    : e.cible.type === "bpm" ? (e.cible.min === e.cible.max ? `${e.cible.min}bpm` : `${e.cible.min}-${e.cible.max}bpm`) : "";
  return [e.lap ? "lap" : "", dureeCourte(e.s), c, e.cadence ? `@${e.cadence}` : ""].filter(Boolean).join(" ");
}

// La séance en mots, pour la description Strava d'une sortie sans consignes écrites
// (séance du catalogue, faite « à la main ») : une ligne par partie (25/11/2026).
const minutesLisibles = (s: number) => s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}` : `${s / 60} min`;
function etapeLisible(e: Etape): string {
  const c = e.rampe ? `de ${e.rampe.de} à ${e.rampe.a} W`
    : e.cible.type === "w" ? (e.cible.min === e.cible.max ? `${e.cible.min} W` : `${e.cible.min}-${e.cible.max} W`)
    : e.cible.type === "bpm" ? `cœur ${texteBpm(e.cible)}` : "libre";
  return `${minutesLisibles(e.s)} ${c}${e.cadence ? ` à ${e.cadence} tr/min` : ""}`;
}
export function versTexteLisible(blocs: Bloc[]): string {
  return blocs.map((b) => b.fois > 1
    ? `${b.fois} × (${b.etapes.map(etapeLisible).join(" + ")})`
    : b.etapes.map(etapeLisible).join("\n")).join("\n");
}

export function versCourt(blocs: Bloc[]): string {
  return blocs.map((b) => b.fois > 1
    ? `${b.fois}x(${b.etapes.map(etapeCourte).join(" / ")})${b.sansFin ? "!" : ""}`
    : b.etapes.map(etapeCourte).join(", ")).join(", ");
}

export type Lecture = { blocs: Bloc[]; erreurs: string[] };

/** « 10' 150W, 5x(4' 300W / 3' 150W), 10' 140W » → blocs. Virgules ou retours à la ligne. */
export function depuisCourt(texte: string, ftp: number): Lecture {
  const blocs: Bloc[] = [], erreurs: string[] = [];
  // Découpe au premier niveau : les virgules dans une parenthèse restent dedans.
  const morceaux: string[] = [];
  let prof = 0, cur = "";
  for (const ch of texte) {
    if (ch === "(") prof++;
    if (ch === ")") prof = Math.max(0, prof - 1);
    if ((ch === "," || ch === "\n" || ch === ";") && prof === 0) { morceaux.push(cur); cur = ""; } else cur += ch;
  }
  morceaux.push(cur);
  for (const brut of morceaux.map((x) => x.trim()).filter(Boolean)) {
    // « ! » : sans la dernière récup. Les parenthèses sont facultatives (11/11/2026 :
    // « 5x 4' 300W » donnait une seule étape, le « 5x » se perdait sans rien dire).
    const rep = /^(\d+)\s*[x×]\s*\((.*)\)\s*(!)?$/i.exec(brut) ?? /^(\d+)\s*[x×]\s+([^!]+?)\s*(!)?$/i.exec(brut);
    const fois = rep ? Number(rep[1]) : 1;
    const parties = rep ? rep[2].split(/[/+,]/) : [brut];
    const etapes: Etape[] = [];
    for (const p of parties.map((x) => x.trim()).filter(Boolean)) {
      const e = etapeDepuisCourt(p, ftp);
      if (e) etapes.push(e); else erreurs.push(`« ${p} » : il manque une durée (ex. 4' ou 30")`);
    }
    if (etapes.length && fois >= 1) blocs.push({ fois: Math.min(fois, 50), etapes, ...(rep?.[3] && fois > 1 && etapes.length > 1 ? { sansFin: true } : {}) });
  }
  return { blocs, erreurs };
}

function etapeDepuisCourt(p: string, ftp: number): Etape | null {
  let jetons = p.replace(/\s*-\s*/g, "-").replace(/\s*>\s*/g, ">").split(/\s+/).filter(Boolean);
  const lap = jetons.some((j) => j.toLowerCase() === "lap");
  jetons = jetons.filter((j) => j.toLowerCase() !== "lap");
  const i = jetons.findIndex((j) => lireDuree(j) != null);
  if (i < 0) return null;
  const s = lireDuree(jetons[i])!;
  if (s <= 0) return null;
  // Un nombre sans unité vise des watts : « 250 », « 200-250 », « 100>200 »
  // (11/11/2026 : la cible se perdait sans rien dire). Trois chiffres au moins,
  // sauf pour une rampe : « 4' 30 » est plus sûrement un « 4'30 » mal collé.
  const reste = jetons.filter((_, k) => k !== i).map((j) => (/^(?:\d{3,4}(?:-\d{3,4})?|\d{2,4}>\d{2,4})$/.test(j) ? `${j}w` : j));
  return { s, ...lireCible(reste, ftp), ...(lap ? { lap: true } : {}) };
}
