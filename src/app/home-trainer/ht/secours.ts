// ─────────────────────────────────────────────────────────────────────────
// Home-trainer : la copie de secours d'une sortie (logique pure, sans stockage).
// Une sortie est copiée sur l'appareil dès la fin (et en brouillon pendant le
// pédalage) ; la copie n'est retirée qu'une fois ht-envoi répondu sans erreur.
// Fichier partagé app ↔ site (Site-Coach/src/app/home-trainer/ht/secours.ts).
// ─────────────────────────────────────────────────────────────────────────

import type { Point, Tour } from "./moteur";
import { dureeTotale, type Bloc } from "./seance";

export const CLE_ENVOIS = "ht:envois-en-attente";
export const CLE_BROUILLON = "ht:brouillon";
export const MAX_ESSAIS = 3;
export const AGE_MAX_MS = 7 * 86_400_000;
export const BROUILLON_MAX_MS = 24 * 3_600_000;
const MIN_POINTS = 30;

export type Sortie = {
  id: string; cree_le: number; userId: string; sessionId: string | null;
  titre: string; blocs: Bloc[]; texteCourt: string | null; jour: string;   // jour : AAAA-MM-JJ
  points: Point[]; tours: Tour[]; rr: { ts: number; s: number }[];
  allegee?: string | null;           // le home-trainer a allégé la séance prévue : les étapes vraiment lancées
  flux?: unknown;                    // gardé même quand les points sont allégés
  compliment: string; rpe: number | null; essais: number;
  maj?: number;                      // brouillon : dernière écriture
  creee?: boolean;                   // la séance `sessionId` a été créée pour cette sortie (pas une séance du planning)
  gardee?: boolean;                  // la sortie est déjà dans notre base (ht-garder) : il ne reste que Strava / intervals.icu
};

/** Séance allégée après la salle : on range les étapes vraiment lancées et leur durée. Sans ça,
 *  l'analyse compte « pas fait » un bloc jamais demandé (Tempo 3 × 10' lancé en 2 × 10', 22/12/2026). */
export const etapesLancees = (allegee: string | null | undefined, blocs: Bloc[]) => (allegee && blocs.length
  ? { workout_text: allegee, workout_target: "POWER", prescribed_hour: Math.round((dureeTotale(blocs) / 3600) * 100) / 100 } : {});

export const nouvelId = (now: number) => `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function lire(brut: string | null): Sortie[] {
  if (!brut) return [];
  try {
    const l = JSON.parse(brut);
    return Array.isArray(l) ? l.filter((s) => s && typeof s.id === "string" && typeof s.userId === "string") : [];
  } catch { return []; }
}

export const ajouter = (l: Sortie[], s: Sortie) => [...l.filter((x) => x.id !== s.id), s];
export const retirer = (l: Sortie[], id: string) => l.filter((x) => x.id !== id);
export const modifier = (l: Sortie[], id: string, patch: Partial<Sortie>) => l.map((x) => (x.id === id ? { ...x, ...patch } : x));
export const nettoyer = (l: Sortie[], now: number) => l.filter((s) => now - s.cree_le <= AGE_MAX_MS);

/** Il reste de quoi refaire le fichier (sinon la copie allégée ne garde que le flux). */
export const renvoyable = (s: Sortie) => s.points.length >= MIN_POINTS;

/** Les copies de cet utilisateur à renvoyer maintenant. */
export const aRenvoyer = (l: Sortie[], userId: string) => l.filter((s) => s.userId === userId && renvoyable(s) && s.essais < MAX_ESSAIS);
/** Celles qu'on a arrêté d'essayer : à montrer, avec « Réessayer ». */
export const bloquees = (l: Sortie[], userId: string) => l.filter((s) => s.userId === userId && s.essais >= MAX_ESSAIS);
export const noterEssai = (l: Sortie[], id: string) => modifier(l, id, { essais: (l.find((x) => x.id === id)?.essais ?? 0) + 1 });
export const remettreEssais = (l: Sortie[], userId: string) => l.map((s) => (s.userId === userId ? { ...s, essais: 0 } : s));

/** Le brouillon vaut d'être proposé : même personne, moins de 24 h, au moins 30 s. */
export const brouillonUtilisable = (b: Sortie | null, userId: string, now: number) =>
  !!b && b.userId === userId && b.points.length >= MIN_POINTS && now - (b.maj ?? b.cree_le) <= BROUILLON_MAX_MS;

/** ht-garder a répondu : la sortie est en base. La copie ne garde que ce qui reste à envoyer (le .fit) : plus de flux. */
export const apresGarde = (s: Sortie): Sortie => ({ ...s, gardee: true, flux: undefined });
/** Le flux à joindre à ht-envoi : rien si la sortie est déjà gardée (corps plus léger), sinon le filet. */
export const fluxPourEnvoi = (s: Sortie, calcule: unknown) => (s.gardee ? undefined : s.flux ?? calcule);
/** Des courbes d'une autre source (Strava, icu, montre) sont arrivées : la copie n'a plus lieu d'être. Les nôtres (« ht ») ne comptent pas. */
export const sortieDejaArrivee = (source: string | null | undefined) => !!source && source !== "ht";
/** ht-garder / ht-envoi répondent sans erreur (« ignoree » compris : la règle anti-doublon a décidé). */
export const gardeReussie = (erreur: unknown, reponse: { error?: string; status?: string } | null | undefined) => !erreur && !reponse?.error && reponse?.status !== "erreur";

/** Moins de 5 min : un essai (capteur, réglage…), gardé à part ; la séance prévue reste à faire (22/12/2026). */
export const ESSAI_S = 300;
export const TITRE_ESSAI = "Essai home-trainer";
/** La copie est celle d'un essai dont la séance à part n'existe pas encore. */
export const essaiACreer = (s: Sortie) => s.points.length < ESSAI_S && !s.creee;

/** Allège une copie : plus de points, on garde le flux (petit). */
export const allegee = (s: Sortie): Sortie => ({ ...s, points: [], rr: [] });

/** Texte JSON de la liste ; si trop gros, on allège les plus anciennes copies d'abord. */
export function serialiser(l: Sortie[], max = 4_000_000): string {
  let cur = l;
  let t = JSON.stringify(cur);
  const ordre = [...l].sort((a, b) => a.cree_le - b.cree_le);
  for (const s of ordre) {
    if (t.length <= max) break;
    cur = cur.map((x) => (x.id === s.id ? allegee(x) : x));
    t = JSON.stringify(cur);
  }
  return t;
}

/** « 45 min, hier 18 h » */
export function libelleSortie(s: Sortie, now: number): string {
  const fin = new Date(s.maj ?? s.cree_le);
  const auj = new Date(now);
  const j0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const ecart = Math.round((j0(auj) - j0(fin)) / 86_400_000);
  const quand = ecart <= 0 ? "aujourd'hui" : ecart === 1 ? "hier" : `le ${String(fin.getDate()).padStart(2, "0")}/${String(fin.getMonth() + 1).padStart(2, "0")}`;
  const min = Math.max(1, Math.round(s.points.length / 60));
  return `${min} min, ${quand} ${fin.getHours()} h`;
}
