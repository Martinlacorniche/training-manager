// Ce que la page course lit pour faire le plan. Partagé app ↔ site
// (Site-Coach/src/app/plan-course-donnees.ts) : garder les deux identiques.
import type { SupabaseClient } from "@supabase/supabase-js";
import { lireGpx, ranger, type Entree, type ParcoursLu } from "./plan-course";

export type Chiffres = Pick<Entree, "ftp" | "poids" | "vma" | "cs" | "niveau" | "zones" | "chaleurMin"> & { temperature: number | null; conseils: string[] };

const nb = (x: unknown) => (Number(x) > 0 ? Number(x) : null);

export async function chiffresCourse(sb: SupabaseClient, c: any): Promise<Chiffres> {
  const limite = new Date(Date.now() - 240 * 86_400_000).toISOString().slice(0, 10);
  const dans = (Date.parse(`${c.date}T12:00:00Z`) - Date.now()) / 86_400_000;
  const [{ data: m }, { data: p }, { data: n }, { data: v }, chaud, temperature] = await Promise.all([
    sb.from("athlete_metrics").select("ftp_w, vma_kmh, hr_zones").eq("user_id", c.user_id).maybeSingle(),
    sb.from("profil_physique").select("poids_kg").eq("user_id", c.user_id).maybeSingle(),
    sb.from("niveau_course").select("niveau").eq("user_id", c.user_id).gte("jour", limite).order("jour", { ascending: false }).limit(1).maybeSingle(),
    sb.from("vitesse_critique").select("cs").eq("user_id", c.user_id).eq("sport", "course").eq("statut", "estimee").gte("jour", limite).order("jour", { ascending: false }).limit(1).maybeSingle(),
    dans > -1 && dans < 14 ? sb.functions.invoke("chaleur", { body: { athleteId: c.user_id } }).then((r) => r.data?.course ?? null).catch(() => null) : null,
    dans > -1 && dans < 14 ? temperatureDepart(c) : null,
  ]);
  const sienne = chaud && chaud.date === c.date && chaud.nom === c.name ? chaud : null;
  return {
    ftp: nb(m?.ftp_w), vma: nb(m?.vma_kmh), zones: Array.isArray(m?.hr_zones) ? m.hr_zones.map(Number) : null,
    poids: nb(p?.poids_kg), niveau: nb(n?.niveau), cs: nb(v?.cs),
    chaleurMin: nb(sienne?.temps_en_plus_min), conseils: Array.isArray(sienne?.conseils) ? sienne.conseils.slice(1, 3) : [], temperature,
  };
}

/** La température prévue au lieu et à l'heure du départ de la course. */
async function temperatureDepart(c: any): Promise<number | null> {
  if (c.lieu_lat == null || c.lieu_lng == null) return null;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${Number(c.lieu_lat).toFixed(2)}&longitude=${Number(c.lieu_lng).toFixed(2)}&hourly=temperature_2m&timezone=Europe%2FParis&start_date=${c.date}&end_date=${c.date}`).then((x) => x.json());
    const t = r?.hourly?.temperature_2m?.[Number(String(c.heure_depart ?? "09:00").slice(0, 2))];
    return typeof t === "number" ? Math.round(t) : null;
  } catch { return null; }
}

// ── Le parcours depuis Strava (fonction strava-parcours) ──────────────────
export type Itineraire = { id: string; nom: string; km: number; dplus: number };
const DIT: Record<string, string> = {
  pas_connecte: "Connecte d'abord Strava dans les réglages.",
  occupe: "Strava est débordé. Réessaie dans un quart d'heure.",
  lien_inconnu: "Ce n'est pas un lien d'itinéraire Strava.",
  prive: "Ce parcours est privé. Rends-le public sur Strava, puis réessaie.",
  sans_altitude: "Ce parcours n'a pas l'altitude.",
};
const phrase = (d: any) => DIT[d?.statut] ?? "Strava ne répond pas. Réessaie.";

export async function mesItineraires(sb: SupabaseClient, userId: string): Promise<{ liste?: Itineraire[]; erreur?: string }> {
  const { data, error } = await sb.functions.invoke("strava-parcours", { body: { action: "liste", user_id: userId } });
  return !error && Array.isArray(data?.itineraires) ? { liste: data.itineraires } : { erreur: phrase(data) };
}

export async function lireParcours(sb: SupabaseClient, userId: string, quoi: { id: string } | { lien: string }): Promise<{ lu?: ParcoursLu; erreur?: string }> {
  const { data, error } = await sb.functions.invoke("strava-parcours", { body: { action: "lire", user_id: userId, ...quoi } });
  if (error || (!data?.gpx && !data?.points)) return { erreur: phrase(data) };
  const lu = data.gpx ? lireGpx(data.gpx) : ranger(data.points);
  return lu ? { lu } : { erreur: DIT.sans_altitude };
}

/** Ce qu'on garde : la distance et le dénivelé déjà notés (ceux de l'organisateur) restent. */
export const aGarder = (c: any, lu: ParcoursLu) => ({ parcours: lu.parcours, ...(Number(c.distance_km) ? {} : { distance_km: lu.km }), ...(Number(c.elevation_d_plus) ? {} : { elevation_d_plus: lu.dplus }) });
