// Fichier partagé app ↔ site : copie de App-Coach/lib/sessionReading.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// sessionReading — traduit une séance en signaux lisibles (sans IA) :
//   type de séance · conformité à l'intention · ressenti (RPE) vs coût réel.
// Déterministe, à partir de ce qu'on a déjà en base. Réutilisé par l'écran
// d'analyse ET la future page Progression (mêmes buckets).
// ─────────────────────────────────────────────────────────────────────────

import { blocsDe, valeurBloc, verdictBlocs, type BlocsSeance } from "./blocs-seance";

export type SessionType =
  | "recup" | "endurance" | "sortie_longue" | "tempo" | "seuil" | "vma" | "competition" | "libre";

export type Reading = {
  type: SessionType;
  typeLabel: string;
  typeEmoji: string;
  typeSource: "athlete" | "auto";      // "athlete" = corrigé à la main, sinon déduit
  conformity: "ok" | "trop_dur" | "trop_facile" | "constat" | "na";
  conformityLabel: string;
  conformityWhy: string | null;        // le chiffre qui a produit le verdict
  conformitySource: "puissance" | "cardio" | "allure" | null;
  rpe: number | null;
  cost: number | null;                 // coût objectif 1-10 (dérivé des zones FC)
  coherence: "aligne" | "couteux" | "facile" | "na";
  coherenceText: string;
  domZone: number | null;              // zone FC dominante, 0-based
  effortWord: string | null;           // facile / tempo / soutenue / rapide
  driftWord: string | null;            // stable / légère / élevée
  blocs?: BlocsSeance | null;          // les efforts prévus, retrouvés et jugés un par un (22/12/2026)
  titre?: string;                      // la phrase tirée des blocs ; absente sans bloc
  prevu?: string;                      // « Prévu : 246 W par bloc »
};

export type ReadingInput = {
  sport?: string;
  intensity?: string;                  // basse | moyenne | haute (prescrite)
  title?: string;
  plannedInter?: string;
  durationSec?: number | null;
  timeInZone?: number[] | null;        // secondes par zone FC
  hrDrift?: number | null;
  rpe?: number | null;
  sessionType?: string | null;         // type choisi par l'athlète (override, séance libre)
  vmaKmh?: number | null;              // VMA de l'athlète (km/h) — pour juger l'allure
  peakSpeedKmh?: number | null;        // meilleure vitesse SOUTENUE de la séance (km/h, ~45-60 s)
  ftpW?: number | null;                // FTP de l'athlète (W) — pour juger le vélo à la puissance
  tss?: number | null;                 // TSS puissance déjà calculé à la synchro
  powerCurve?: Record<string, number> | null; // meilleure puissance par durée (secondes → W)
  test?: boolean;                      // séance-test (rampe, calibrage…) : à fond par définition
};

const EMOJI: Record<SessionType, string> = {
  recup: "🌿", endurance: "🏃", sortie_longue: "🕒", tempo: "🎯", seuil: "🔥", vma: "⚡", competition: "🏁", libre: "🎽",
};
const LABEL: Record<SessionType, string> = {
  recup: "Récupération", endurance: "Endurance", sortie_longue: "Sortie longue",
  tempo: "Tempo", seuil: "Seuil", vma: "VMA / Intervalles", competition: "Compétition / Test", libre: "Séance libre",
};

const ENDURANCE_SPORTS = /^(run|trail|v[ée]lo|natation)$/i;

// Mots-clés → type. À n'appliquer QU'À UN TEXTE COURT ET VOULU (le titre) : sur du
// texte long, chaque mot-clé finit par apparaître au moins une fois.
function keywordType(txt: string, long: boolean): SessionType | null {
  if (/\btests?\b|comp[ée]t|\bchrono\b|\brecord|champion(?:ship|nat)/.test(txt)) return "competition";
  if (/r[ée]cup|d[ée]contract|reg[ée]n|tr[eè]s souple/.test(txt)) return "recup";
  if (/vma|fractionn|intervalle|30\s*[\/'’]\s*30|r[ée]p[ée]tition|piste/.test(txt)) return "vma";
  if (/seuil|tempo run/.test(txt)) return "seuil";
  if (/tempo|allure marathon|sweet\s*spot|\bsst\b/.test(txt)) return "tempo";
  if (/sortie longue|\bsl\b|long run|endurance longue/.test(txt)) return "sortie_longue";
  if (/endurance|footing|\bef\b/.test(txt)) return long ? "sortie_longue" : "endurance";
  return null;
}

// Type déduit du titre (fort), puis de la structure chiffrée, puis de l'intensité prescrite.
function classify(inp: ReadingInput): SessionType {
  const long = (inp.durationSec ?? 0) >= 5400;      // 1h30+
  const veryLong = (inp.durationSec ?? 0) >= 9000;  // 2h30+ : plus aucune séance de qualité

  // 1) Le TITRE décide : court, choisi par le coach, sans bruit.
  //    Le détail (planned_inter) n'est PAS passé aux mots-clés : les consignes
  //    d'exécution contiennent presque toujours « récup 1'30 », « sans chercher le
  //    chrono », « teste tes sensations »… ce qui flaguait à tort toute séance
  //    programmée en « Compétition / Test ».
  const byTitle = keywordType((inp.title ?? "").toLowerCase(), long);
  if (byTitle) return byTitle;

  // 2) Structure chiffrée du détail : peu ambiguë, mais seulement en endurance
  //    (en Renfo/Muscu, « 4x12 » ce sont des répétitions, pas du seuil).
  if (ENDURANCE_SPORTS.test(inp.sport ?? "")) {
    const inter = (inp.plannedInter ?? "").toLowerCase();
    if (/30\s*[\/'’]\s*30|\d+\s*[x*]\s*(30|40|45|200|300|400)(?!\d)/.test(inter)) return "vma";
    if (/\d+\s*[x*]\s*(8|10|12|15)(?!\d)/.test(inter)) return "seuil";
  }

  // 2 bis) Hors sports d'endurance (Renfo, Muscu, Autre), on s'arrête là. L'intensité
  //    prescrite n'y décrit pas une zone cardiaque : un gainage « intensité haute »
  //    n'est pas du seuil, et le typer ainsi affichait « Plus facile que prévu — sous
  //    le seuil » sur une séance d'abdos.
  if (!ENDURANCE_SPORTS.test(inp.sport ?? "")) return "libre";

  // 3) À défaut, l'intensité prescrite — bornée par la durée. Sans mot-clé ni
  //    structure chiffrée, « haute » sur 2h30+ décrit une cyclo ou une sortie
  //    dure, jamais un travail au seuil : on ne tient pas 6 h au seuil, et la
  //    juger comme telle la déclarait « trop facile ».
  if (inp.intensity === "haute") return veryLong ? "sortie_longue" : "seuil";
  if (inp.intensity === "moyenne") return long ? "sortie_longue" : "tempo";
  if (inp.intensity === "basse") return long ? "sortie_longue" : "endurance";
  return "libre"; // ni mot-clé ni intensité prescrite → séance non planifiée, on ne juge pas
}

// Modulation du coût par la DURÉE. Le barème ci-dessous ne lit que des FRACTIONS de temps :
// un footing de 16 min et une sortie de 4 h passés dans les mêmes zones sortaient au
// même score, alors que le coût d'une séance c'est l'intensité MULTIPLIÉE par le temps
// passé dedans. Exposant 0,4 (et non 1) : le coût ressenti croît beaucoup moins vite
// que la durée — doubler le temps ne double pas la difficulté. Bornes 0,60-1,30 pour
// qu'une VMA courte reste dure et qu'une très longue sortie ne sature pas d'office.
// Calé sur 46 séances notées : le coût dépassait le RPE de +0,5 en moyenne (+1,3 sur
// les séances faciles), il est désormais centré (biais 0,0 ; erreur 1,6 → 1,2).
const COST_REF_SEC = 5400;   // 90 min = séance de référence, facteur 1,00
function durationFactor(sec: number | null | undefined): number {
  if (!sec || sec <= 0) return 1;   // durée inconnue → on ne module pas
  return Math.max(0.6, Math.min(1.3, Math.pow(sec / COST_REF_SEC, 0.4)));
}

// Impact réel 1-10 : mélange de l'intensité MOYENNE (charge aérobie globale), du
// PIC atteint (zone FC la plus haute réellement tenue) et de la DURÉE. Le pic empêche
// une séance à intervalles — brève mais dure — de passer pour un footing facile :
// une VMA noyée dans de l'échauffement/récup a une moyenne basse mais un pic élevé.
function objectiveCost(tiz: number[] | null | undefined, durSec?: number | null): number | null {
  if (!tiz || !tiz.length) return null;
  const N = tiz.length;
  const total = tiz.reduce((a, b) => a + b, 0) || 1;
  // Poids par POSITION RELATIVE (robuste à 4, 5 ou 6 zones), mais NON LINÉAIRE : le coût
  // ressenti ne monte pas proportionnellement au numéro de zone. Un barème linéaire plaçait
  // une séance passée entièrement en zone médiane à 6/10, alors qu'un athlète note ce même
  // footing 3-4 — d'où un coût supérieur au RPE sur 85 % des séances, et un « ressenti facile,
  // bon signe de forme » affiché 6 fois sur 10. Ancrages visés (5 zones) : 1 / 2 / 4 / 7 / 10.
  const w = (i: number, top: number) => 1 + (top - 1) * Math.pow(i / Math.max(1, N - 1), 1.4);
  let avg = 0;
  for (let i = 0; i < N; i++) avg += (tiz[i] / total) * w(i, 9.5);
  // Pic : zone la plus haute tenue au moins ~30 s (le pic cardiaque = signal fort).
  let top = 0;
  for (let i = 0; i < N; i++) if (tiz[i] >= 30) top = i;
  const peak = w(top, 10);
  // GARDE-FOU : le pic ne tire l'impact vers le haut que proportionnellement au temps passé
  // DANS CETTE ZONE-LÀ. On mesurait avant le volume des 2 zones du haut, saturé dès 5 % : sur
  // 5 zones, la 4e est de l'endurance haute, si bien qu'une sortie Z2/Z3 avec 3 % de pointe
  // décrochait le bonus maximal et ressortait à 9/10.
  const peakCredit = Math.min(1, (tiz[top] ?? 0) / total / 0.10);
  const impact = (avg + (peak - avg) * 0.6 * peakCredit) * durationFactor(durSec);
  return Math.max(1, Math.min(10, Math.round(impact)));
}

// Verdict de conformité + le chiffre qui l'a produit (l'athlète doit pouvoir
// vérifier, pas seulement subir). `src` = la mesure sur laquelle on a tranché.
type Verdict = { v: Reading["conformity"]; why: string; src: Reading["conformitySource"]; label?: string };

const pctTxt = (x: number) => `${Math.round(x * 100)} %`;
const decTxt = (x: number) => x.toFixed(2).replace(".", ",");

// ── Facteur d'intensité (vélo) ────────────────────────────────────────────
// Reconstruit depuis le TSS déjà stocké : TSS = durée × IF² / 3600 × 100,
// donc IF = √(TSS × 36 / durée). Évite de recalculer une NP sur les streams
// sous-échantillonnés (250 pts), où la taille de bucket varie avec la durée et
// fausserait la moyenne mobile 30 s. `durSec` doit être le temps EN MOUVEMENT, la
// même base que celle du TSS calculé à la synchro : sur une sortie hachée le temps
// écoulé peut le dépasser de 25 %, ce qui sous-estimait l'IF de plus de 0,05.
function intensityFactor(tss: number | null | undefined, durSec: number | null | undefined): number | null {
  if (!tss || !durSec || durSec <= 0) return null;
  return Math.sqrt((tss * 36) / durSec);
}

// ── Conformité à la PUISSANCE (vélo) ──────────────────────────────────────
// À vélo la FC est un mauvais juge : elle monte avec la chaleur, la position et
// la déshydratation, et les zones sont le plus souvent calées sur la course (à
// vélo la FCmax est 5-10 bpm plus basse) — une sortie tranquille finit alors
// « trop dure ». Quand on a la FTP, on juge sur le travail réellement produit.
//
// Séances continues (récup/endurance/SL) → l'IF global, qui mesure la DOSE.
// Séances structurées (tempo/seuil/VMA) → la meilleure puissance SOUTENUE sur
// une fenêtre adaptée, car l'IF global d'une séance à intervalles est écrasé par
// les récups et les descentes (une VMA en côte peut tomber à IF 0,60).
//
// Renvoie null si la donnée manque → l'appelant retombe sur la FC.
function powerVerdict(
  type: SessionType,
  ftp: number | null | undefined,
  tss: number | null | undefined,
  durSec: number | null | undefined,
  curve: Record<string, number> | null | undefined,
): Verdict | null {
  if (!ftp || ftp <= 0) return null;
  const IF = intensityFactor(tss, durSec);
  // % de FTP tenu sur une fenêtre EXACTE de la courbe de puissance. Pas de
  // repli sur une fenêtre plus courte : 5 min et 15 min n'ont pas les mêmes
  // seuils, un repli silencieux produirait un faux verdict.
  const at = (sec: number): number | null => {
    const w = curve?.[String(sec)];
    return w && w > 0 ? w / ftp : null;
  };
  const p5 = at(300), p15 = at(900);

  const dose = (max: number, mot: string): Verdict | null => {
    if (IF == null) return null;
    return IF <= max
      ? { v: "ok", why: `IF ${decTxt(IF)} — dans la fenêtre ${mot} (≤ ${decTxt(max)})`, src: "puissance" }
      : { v: "trop_dur", why: `IF ${decTxt(IF)}, au-dessus de la fenêtre ${mot} (≤ ${decTxt(max)})`, src: "puissance" };
  };

  switch (type) {
    case "recup":     return dose(0.62, "récup");
    case "endurance": return dose(0.75, "endurance");
    case "sortie_longue": return dose(0.75, "endurance");
    case "tempo": {
      if (p15 != null) {
        const w = `meilleurs 15 min à ${pctTxt(p15)} de la FTP`;
        if (p15 > 0.95) return { v: "trop_dur", why: `${w} — c'est du seuil (tempo : 76-95 %)`, src: "puissance" };
        if (p15 < 0.76) return { v: "trop_facile", why: `${w} (tempo : 76-95 %)`, src: "puissance" };
        return { v: "ok", why: `${w} — pile dans la fenêtre tempo (76-95 %)`, src: "puissance" };
      }
      return dose(0.85, "tempo");
    }
    case "seuil": {
      if (p15 == null) return null;
      const w = `meilleurs 15 min à ${pctTxt(p15)} de la FTP`;
      return p15 >= 0.88
        ? { v: "ok", why: `${w} — allure de seuil tenue (≥ 88 %)`, src: "puissance" }
        : { v: "trop_facile", why: `${w}, sous le seuil (≥ 88 %)`, src: "puissance" };
    }
    case "vma": {
      if (p5 == null) return null;
      const w = `meilleurs 5 min à ${pctTxt(p5)} de la FTP`;
      return p5 >= 1.0
        ? { v: "ok", why: `${w} — vraie intensité PMA (≥ 100 %)`, src: "puissance" }
        : { v: "trop_facile", why: `${w}, en dessous de la PMA (≥ 100 %)`, src: "puissance" };
    }
    default: return null;
  }
}

// ── Conformité à la FC (défaut : course, trail, nage, vélo sans capteur) ──
// paceRatio = meilleure vitesse soutenue / VMA (null si allure/VMA indispo).
// Sur seuil/VMA on juge en OU : FC atteinte OU allure proche de la VMA — car sur les
// efforts courts la FC traîne alors que l'allure, elle, prouve l'intensité.
function hrVerdict(type: SessionType, tiz: number[] | null | undefined, paceRatio: number | null): Verdict {
  const na: Verdict = { v: "na", why: "", src: null };
  if (!tiz || !tiz.length) return na;
  const N = tiz.length;
  const total = tiz.reduce((a, b) => a + b, 0) || 1;
  const f = tiz.map((z) => z / total);
  const hard = (f[N - 1] ?? 0) + (f[N - 2] ?? 0);   // 2 zones du haut (robuste à 4/5/6 zones)
  let top = 0;
  for (let i = 0; i < N; i++) if (tiz[i] >= 30) top = i;
  const topFrac = top / Math.max(1, N - 1);
  const hardTxt = `${pctTxt(hard)} du temps dans les 2 zones FC hautes`;
  const zoneTxt = `FC montée jusqu'en Z${top + 1}`;
  const paceTxt = paceRatio != null ? ` · allure à ${pctTxt(paceRatio)} de la VMA` : "";

  switch (type) {
    case "recup": case "endurance": case "sortie_longue":
      return hard > 0.25
        ? { v: "trop_dur", why: `${hardTxt} (attendu < 25 %)`, src: "cardio" }
        : { v: "ok", why: `${hardTxt} — resté en aisance (< 25 %)`, src: "cardio" };
    case "tempo":
      if (hard > 0.4) return { v: "trop_dur", why: `${hardTxt} (attendu < 40 %)`, src: "cardio" };
      return topFrac <= 0.34
        ? { v: "trop_facile", why: `${zoneTxt} seulement — le tempo demande plus haut`, src: "cardio" }
        : { v: "ok", why: `${hardTxt}, ${zoneTxt} — cohérent avec du tempo`, src: "cardio" };
    case "seuil": {
      const hrOk = topFrac > 0.34;                              // FC sortie de l'aisance
      const paceOk = paceRatio != null && paceRatio >= 0.86;    // ~86 % VMA = allure de seuil tenue
      if (paceOk) return { v: "ok", why: `Allure à ${pctTxt(paceRatio!)} de la VMA — seuil tenu (≥ 86 %)`, src: "allure" };
      return hrOk
        ? { v: "ok", why: `${zoneTxt} — FC au niveau du seuil${paceTxt}`, src: "cardio" }
        : { v: "trop_facile", why: `${zoneTxt}${paceTxt} — sous le seuil`, src: "cardio" };
    }
    case "vma": {
      const hrOk = topFrac >= 0.66;                             // FC a touché le haut
      const paceOk = paceRatio != null && paceRatio >= 0.92;    // ~92 % VMA soutenue = vraie VMA
      if (paceOk) return { v: "ok", why: `Allure à ${pctTxt(paceRatio!)} de la VMA — vraie intensité (≥ 92 %)`, src: "allure" };
      return hrOk
        ? { v: "ok", why: `${zoneTxt} — FC a touché le haut${paceTxt}`, src: "cardio" }
        : { v: "trop_facile", why: `${zoneTxt}${paceTxt} — l'intensité VMA n'est pas atteinte`, src: "cardio" };
    }
    // Reste `libre` (activité importée sans plan) et `competition` : aucune intention
    // à respecter, donc rien à déclarer conforme ou non. Mais les laisser sans verdict
    // laissait 61 % des séances muettes — tout ce que l'athlète fait hors plan. On
    // décrit alors ce que la séance A ÉTÉ, sans la juger.
    default: {
      const label = hard >= 0.5 ? "Grosse séance"
        : hard >= 0.25 ? "Séance soutenue"
        : hard >= 0.10 ? "Séance en aisance"
        : "Séance facile";
      return { v: "constat", why: `${hardTxt} · ${zoneTxt}`, src: "cardio", label };
    }
  }
}

const CONF_LABEL: Record<Reading["conformity"], string> = {
  ok: "Conforme",
  trop_dur: "Plus intense que prévu",
  trop_facile: "Plus facile que prévu",
  constat: "",   // dépend des zones réellement tenues → fourni par le verdict lui-même
  na: "",
};

const EFFORT = ["facile", "facile", "tempo", "soutenue", "rapide"];

// Types que l'athlète peut choisir à la main sur une séance libre (dans l'ordre d'effort).
export const SELECTABLE_TYPES = (["recup", "endurance", "sortie_longue", "tempo", "seuil", "vma", "competition"] as SessionType[])
  .map((t) => ({ type: t, label: LABEL[t], emoji: EMOJI[t] }));

export function buildReading(inp: ReadingInput): Reading {
  // Override athlète (fiable) prioritaire sur toute déduction.
  const override = inp.sessionType && inp.sessionType !== "libre" && Object.prototype.hasOwnProperty.call(LABEL, inp.sessionType)
    ? (inp.sessionType as SessionType)
    : null;
  const type = override ?? classify(inp);
  // À vélo avec puissance et FTP (21/10/2026) : l'impact se lit sur les WATTS. Le cardio,
  // jugé avec des zones de course, sous-estimait le vélo (2 × 10 min à 105 % FTP notés 4/10).
  // Calé sur 58 séances vélo notées : écart au ressenti 1,07 contre 1,15 au cardio, hors
  // échantillon, et plus de biais (−0,27 → 0,0). Gain modeste mais réel.
  const IFv = inp.sport === "Vélo" && inp.ftpW ? intensityFactor(inp.tss, inp.durationSec) : null;
  const cost = IFv != null
    ? Math.max(1, Math.min(10, Math.round((-4.9 + 15.5 * IFv) * durationFactor(inp.durationSec))))
    : objectiveCost(inp.timeInZone, inp.durationSec);
  const rpe = inp.rpe ?? null;

  let coherence: Reading["coherence"] = "na";
  let coherenceText = "";
  // Un test à fond (04/11/2026, rampe de Martin) : un ressenti au maximum pour une
  // charge modeste (c'est court) est normal, pas un signe de fatigue.
  if (inp.test && rpe != null) { coherence = "aligne"; coherenceText = "Test à fond : un ressenti au maximum, c'est normal."; }
  else if (rpe != null && cost != null) {
    const d = rpe - cost;
    if (d >= 2) { coherence = "couteux"; coherenceText = "Ressenti plus dur que la charge mesurée — fatigue ou passages intenses ?"; }
    else if (d <= -2) { coherence = "facile"; coherenceText = "Ressenti facile pour la charge — bon signe."; }
    else { coherence = "aligne"; coherenceText = "Ressenti cohérent avec la charge mesurée."; }
  }

  let domZone: number | null = null;
  if (inp.timeInZone && inp.timeInZone.length) {
    domZone = inp.timeInZone.reduce((best, z, i, a) => (z > a[best] ? i : best), 0);
  }

  // La dérive ne se lit que sur un effort régulier d'au moins 40 min : sur un test
  // ou une séance courte, le chiffre ne veut rien dire (−78 % sur une rampe).
  const drift = inp.test || (inp.durationSec ?? 0) < 2400 || Math.abs(inp.hrDrift ?? 0) > 40 ? null : inp.hrDrift;
  const driftWord = drift == null ? null : drift <= 5 ? "stable" : drift <= 8 ? "légère" : "élevée";

  const paceRatio = (inp.vmaKmh && inp.peakSpeedKmh) ? inp.peakSpeedKmh / inp.vmaKmh : null;
  // Vélo avec FTP → la puissance tranche ; sinon (ou donnée manquante) la FC.
  const byPower = /^v[ée]lo$/i.test(inp.sport ?? "")
    ? powerVerdict(type, inp.ftpW, inp.tss, inp.durationSec, inp.powerCurve)
    : null;
  // Un verdict de conformité n'a de sens que sur un sport d'endurance : ailleurs les zones
  // FC ne mesurent pas l'effort (le renfo est dur pour les muscles, léger pour le cœur).
  // Le garde-fou est ici en plus de celui de classify(), pour couvrir les cas où le type
  // vient d'un mot-clé du titre ou d'une correction manuelle de l'athlète.
  const verdict = ENDURANCE_SPORTS.test(inp.sport ?? "")
    ? byPower ?? hrVerdict(type, inp.timeInZone, paceRatio)
    : { v: "na" as const, why: "", src: null };

  return {
    type, typeLabel: LABEL[type], typeEmoji: EMOJI[type],
    typeSource: override ? "athlete" : "auto",
    conformity: verdict.v,
    conformityLabel: verdict.label ?? CONF_LABEL[verdict.v],
    conformityWhy: verdict.v === "na" ? null : verdict.why,
    conformitySource: verdict.src,
    rpe, cost, coherence, coherenceText,
    domZone,
    effortWord: domZone != null ? EFFORT[Math.min(domZone, 4)] : null,
    driftWord,
  };
}

// ─── La lecture d'une séance telle que l'écran d'analyse la montre (09/12/2026) ───
// Une seule source pour l'écran d'analyse ET la fiche coach (app et site) : le
// verdict du panneau coach ne contredit plus jamais la carte de lecture.

export type SeancePourLecture = {
  sport?: string | null; intensity?: string | null; title?: string | null; planned_inter?: string | null; planned_hour?: number | null;
  strava_time_in_zone?: number[] | null; strava_hr_drift?: number | null; rpe?: number | null;
  session_type?: string | null; strava_tss?: number | null; test?: unknown; workout_text?: string | null;
};
export type CourbesPourLecture = { t?: number[] | null; v?: number[] | null; gap?: number[] | null; power_curve?: Record<string, number> | null; watts?: number[] | null; hr?: number[] | null; laps?: { t: number; d: number }[] | null };

/** Meilleure vitesse SOUTENUE (~45 s glissantes) en course/trail, en km/h. Trail : allure ajustée pente. */
export function vitesseSoutenue(sport: string | null | undefined, s: CourbesPourLecture | null | undefined, durSec: number | null): number | null {
  const run = sport === "Run" || sport === "Trail";
  if (!run) return null;
  const series = (sport === "Trail" && s?.gap) ? s.gap : s?.v;
  if (!series || !series.length || !durSec) return null;
  const n = series.length;
  const win = Math.max(1, Math.round(45 / (durSec / n)));
  if (n < win) {
    const mv = series.filter((x) => x > 0.8);
    return mv.length ? Math.round((mv.reduce((a, b) => a + b, 0) / mv.length) * 36) / 10 : null;
  }
  let best = 0, sum = 0;
  for (let i = 0; i < n; i++) {
    sum += series[i];
    if (i >= win) sum -= series[i - win];
    if (i >= win - 1) { const avg = sum / win; if (avg > best) best = avg; }
  }
  return Math.round(best * 36) / 10;
}

export function lectureDeSeance(sess: SeancePourLecture, s: CourbesPourLecture | null | undefined, vmaKmh: number | null, ftpW: number | null): Reading {
  const durSec = s?.t?.length ? s.t[s.t.length - 1] : (sess.planned_hour ? sess.planned_hour * 3600 : null);
  // Durée EN MOUVEMENT (somme des zones) : le temps écoulé compte les pauses.
  const movingSec = (sess.strava_time_in_zone || []).reduce((a, b) => a + (b || 0), 0) || durSec;
  const r = buildReading({
    sport: sess.sport ?? undefined, intensity: sess.intensity ?? undefined, title: sess.title ?? undefined, plannedInter: sess.planned_inter ?? undefined,
    durationSec: movingSec, timeInZone: sess.strava_time_in_zone, hrDrift: sess.strava_hr_drift, rpe: sess.rpe,
    sessionType: sess.session_type, vmaKmh, peakSpeedKmh: vitesseSoutenue(sess.sport, s, durSec),
    ftpW, tss: sess.strava_tss, powerCurve: s?.power_curve, test: !!sess.test,
  });
  // Un plan avec des blocs chiffrés : c'est lui le juge, bloc par bloc.
  const blocs = blocsDe(sess, s, ftpW);
  if (!blocs) return r;
  const v = verdictBlocs(blocs), faits = blocs.blocs.filter((b) => b.fait != null);
  const moy = (k: "fait" | "prevu") => valeurBloc(faits.reduce((a, b) => a + b[k]!, 0) / faits.length, blocs.unite);
  return {
    ...r, blocs, titre: v.titre, prevu: v.prevu, conformity: v.conformity, conformityLabel: CONF_LABEL[v.conformity],
    conformityWhy: `${moy("fait")} de moyenne sur les ${blocs.mot}s faits, pour ${moy("prevu")} demandés`.replace("séries faits", "séries faites"),
    conformitySource: blocs.unite === "W" ? "puissance" : "allure",
  };
}
