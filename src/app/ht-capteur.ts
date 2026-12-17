// ─────────────────────────────────────────────────────────────────────────
// Home-trainer contre capteur de puissance (17/12/2026). Pendant une séance
// avec un capteur branché, l'app garde les watts du capteur et recale le
// home-trainer dessus ; la moyenne des deux est rangée dans sessions.ht_capteur
// pour qu'on voie, séance après séance, si le home-trainer compte juste.
// Fichier partagé app ↔ site (Site-Coach/src/app/ht-capteur.ts).
// ─────────────────────────────────────────────────────────────────────────

export type HtCapteur = { ht: number; capteur: number; s: number };

/** Lu dans la base : null si absent ou incohérent. */
export function lireHtCapteur(x: unknown): HtCapteur | null {
  const o = x as Partial<HtCapteur> | null;
  if (!o || typeof o !== "object") return null;
  const ht = Number(o.ht), capteur = Number(o.capteur), s = Number(o.s);
  if (!(ht > 0) || !(capteur >= 50) || !(s >= 60)) return null;
  return { ht, capteur, s };
}

/** L'écart en % (home-trainer par rapport au capteur) et la phrase de la fiche (« son » pour le coach). */
export function lectureHtCapteur(c: HtCapteur, coach = false): { ecart: number; phrase: string } {
  const ecart = Math.round(((c.ht - c.capteur) / c.capteur) * 100) || 0;   // pas de « -0 »
  const phrase = Math.abs(ecart) < 2
    ? `${coach ? "Son" : "Ton"} home-trainer et ${coach ? "son" : "ton"} capteur sont d'accord.`
    : `${coach ? "Son" : "Ton"} home-trainer compte ${Math.abs(ecart)} % de ${ecart < 0 ? "moins" : "plus"} que ${coach ? "son" : "ton"} capteur.`;
  return { ecart, phrase };
}
