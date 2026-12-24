// L'année en heures FAITES, mois par mois et par sport : « Mon année ».
// Fichier partagé app ↔ site : copie de App-Coach/lib/volume-annee.ts — garder les deux identiques.
export const GROUPES = ["Run", "Trail", "Vélo", "Natation", "Renfo", "Mobilité", "Autre"] as const;
export type Groupe = (typeof GROUPES)[number];
export const NOM_GROUPE: Record<Groupe, string> = { Run: "Course", Trail: "Trail", "Vélo": "Vélo", Natation: "Natation", Renfo: "Renfo", "Mobilité": "Mobilité", Autre: "Autre" };
export const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
export type Ligne = { date: string; planned_hour: number | null; sport: string | null };
export type MoisAnnee = { total: number; parts: { g: Groupe; h: number }[] };

const groupe = (s: string | null): Groupe => (s === "Muscu" ? "Renfo" : (GROUPES as readonly string[]).includes(s ?? "") ? (s as Groupe) : "Autre");

/** Les 12 mois, sports du plus long au plus court ; `dernier` : le dernier mois avec du sport (0-11), ou null. */
export function volumeAnnee(lignes: Ligne[], annee: number): { mois: MoisAnnee[]; total: number; dernier: number | null } {
  const cartes = Array.from({ length: 12 }, () => new Map<Groupe, number>());
  for (const l of lignes) {
    const h = Number(l.planned_hour) || 0;
    if (h <= 0 || !l.date.startsWith(`${annee}-`)) continue;
    const m = cartes[Number(l.date.slice(5, 7)) - 1], g = groupe(l.sport);
    m.set(g, (m.get(g) ?? 0) + h);
  }
  const mois = cartes.map((m) => {
    const parts = [...m].map(([g, h]) => ({ g, h })).sort((a, b) => b.h - a.h);
    return { parts, total: parts.reduce((a, p) => a + p.h, 0) };
  });
  const dernier = mois.reduce((a, m, i) => (m.total > 0 ? i : a), -1);
  return { mois, total: mois.reduce((a, m) => a + m.total, 0), dernier: dernier < 0 ? null : dernier };
}

export type EtapeFilm = { mois: number; g: Groupe; avant: number; cumul: number };
/** Le film du Nouvel An : un mois avec du sport = une étape, avec son sport principal et les heures qui montent. */
export function filmAnnee(mois: MoisAnnee[]): EtapeFilm[] {
  let cumul = 0;
  return mois.flatMap((m, i) => (m.total > 0 ? [{ mois: i, g: m.parts[0].g, avant: cumul, cumul: (cumul += m.total) }] : []));
}
export const DUREE_ETAPE = 1150;

/** « 45 min », « 21 h » : à l'année, les minutes n'apprennent rien. */
export const heures = (h: number) => (h * 60 < 59.5 ? `${Math.round(h * 60)} min` : `${Math.round(h)} h`);
