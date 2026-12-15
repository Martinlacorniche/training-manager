// ─────────────────────────────────────────────────────────────────────────
// La courbe du cœur d'une séance salle ou chrono (15/12/2026) : la ceinture
// mesure chaque seconde, on garde un bpm moyen toutes les 5 s (sessions.salle.fc,
// sessions.chrono.fc), et le temps passé dans chaque zone de l'athlète
// (athlete_metrics.hr_zones : la borne basse de chaque zone). Pur.
// Copie identique de l'app (App-Coach lib/coeur.ts).
// ─────────────────────────────────────────────────────────────────────────

export const PAS_PISTE_MS = 5000;

/** Un bpm moyen toutes les `pas` ms entre debut et fin ; 0 là où la ceinture n'a rien dit. */
export function pisteCoeur(mesures: { ts: number; bpm: number }[], debut: number, fin: number, pas = PAS_PISTE_MS): number[] {
  const n = Math.max(0, Math.ceil((fin - debut) / pas));
  const somme = new Array(n).fill(0), compte = new Array(n).fill(0);
  for (const m of mesures) {
    const i = Math.floor((m.ts - debut) / pas);
    if (i < 0 || i >= n || !(m.bpm >= 30 && m.bpm <= 250)) continue;
    somme[i] += m.bpm; compte[i]++;
  }
  const p = somme.map((s, i) => (compte[i] ? Math.round(s / compte[i]) : 0));
  return p.some((v) => v > 0) ? p : [];
}

/** Les secondes passées dans chaque zone (bornes basses croissantes) ; les trous ne comptent pas. */
export function tempsEnZones(piste: number[], bornes: number[], pas = PAS_PISTE_MS): number[] {
  const z = bornes.map(() => 0);
  if (!bornes.length) return z;
  for (const v of piste) {
    if (!v) continue;
    let k = 0;
    for (let i = 0; i < bornes.length; i++) if (v >= bornes[i]) k = i;
    z[k] += pas / 1000;
  }
  return z;
}
