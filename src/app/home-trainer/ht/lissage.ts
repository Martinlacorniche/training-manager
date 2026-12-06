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
