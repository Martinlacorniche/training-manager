// Petits calculs d'affichage de l'écran de pédalage (retouches du 06/12/2026).

/** Fenêtre glissante : garde les mesures des `ms` dernières millisecondes. */
export type Mesure = { t: number; v: number };

export function pousser(liste: Mesure[], now: number, v: number | null | undefined, ms: number) {
  if (v != null) liste.push({ t: now, v });
  while (liste.length && now - liste[0].t > ms) liste.shift();
}

export function moyenne(liste: Mesure[]): number | null {
  return liste.length ? Math.round(liste.reduce((a, x) => a + x.v, 0) / liste.length) : null;
}

/** « 2:00 à 185 W » devient « 2:00 à 185 W · 105 tr/min » quand l'étape prévoit une cadence. */
export function avecCadence(texte: string, cadence?: number | null): string {
  return cadence ? `${texte} · ${cadence} tr/min` : texte;
}

/** La tuile « Watts visés » : le chiffre à viser (ou la fourchette de l'étape) et, en mots simples,
 *  où on en est avec les watts 3 s. `etat` vaut null tant qu'on n'a pas de mesure. */
export function wattsVises(
  etape: { cible: { type: string; min?: number; max?: number }; rampe?: unknown } | null | undefined,
  cible: number | null,
  ajust: number,
  w3s: number | null,
): { valeur: string; etat: "bon" | "haut" | "bas" | null; texte: string } | null {
  if (!cible) return null;
  // Étape pilotée au cœur : pas de watts à viser, l'app les règle.
  if (etape?.cible.type === "bpm") {
    return (etape.cible.max ?? 0) > 0
      ? { valeur: "Au cœur", etat: null, texte: "watts réglés pour toi" }
      : { valeur: "Libre", etat: null, texte: "à ton rythme" };   // zone sans chiffres : rien à régler
  }
  let lo = cible, hi = cible, valeur = `${cible} W`;
  const c = etape?.cible;
  if (c?.type === "w" && !etape?.rampe && c.min != null && c.max != null && c.min !== c.max) {
    lo = Math.round(c.min * ajust); hi = Math.round(c.max * ajust);
    valeur = `${lo}-${hi} W`;
  } else {
    const tol = Math.max(5, cible * 0.04);
    lo = cible - tol; hi = cible + tol;
  }
  if (w3s == null) return { valeur, etat: null, texte: "en route" };
  if (w3s > hi) return { valeur, etat: "haut", texte: "un peu haut" };
  if (w3s < lo) return { valeur, etat: "bas", texte: "un peu bas" };
  return { valeur, etat: "bon", texte: "tu y es" };
}

/** La tuile « Cœur » quand l'étape a une cible de fréquence cardiaque : « vise 130-145 bpm »,
 *  « vise zone 2 · 112-131 bpm » ; dedans ou non seulement si on a les chiffres. */
export function coeurVise(
  etape: { cible: { type: string; min?: number; max?: number; zone?: [number, number]; pct?: [number, number]; ref?: string } } | null | undefined,
  bpm: number | null,
): { texte: string; bon: boolean | null } | null {
  const c = etape?.cible;
  if (c?.type !== "bpm" || c.min == null || c.max == null) return null;
  const chiffres = c.max > 0 ? (c.min === c.max ? `${c.min} bpm` : `${c.min}-${c.max} bpm`) : "";
  const mot = c.zone ? (c.zone[0] === c.zone[1] ? `zone ${c.zone[0]}` : `zones ${c.zone[0]}-${c.zone[1]}`)
    : c.pct ? `${c.pct[0] === c.pct[1] ? c.pct[0] : `${c.pct[0]}-${c.pct[1]}`} % ${c.ref === "seuil" ? "du seuil" : "FC max"}` : "";
  const texte = `vise ${[mot, chiffres].filter(Boolean).join(" · ")}`;
  if (!chiffres || bpm == null) return { texte, bon: null };
  const lo = c.min === c.max ? c.min - 5 : c.min, hi = c.min === c.max ? c.max + 5 : c.max;
  return { texte, bon: bpm >= lo && bpm <= hi };
}
