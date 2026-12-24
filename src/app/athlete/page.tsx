"use client";
import { demander, prevenir } from "../fenetres";
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { supabase } from "@/lib/supabaseClient";
import StravaSyncDialog from "../StravaSyncDialog";
import StravaMetrics from "../StravaMetrics";
import PartageCoachInfo from "../PartageCoachInfo";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import "dayjs/locale/fr";
import isoWeek from "dayjs/plugin/isoWeek";
import isBetween from "dayjs/plugin/isBetween"; // Correction: Ajout du plugin isBetween
dayjs.locale("fr");
dayjs.extend(isoWeek);
dayjs.extend(isBetween); // Correction: Extension du plugin isBetween


// Icons (Phosphor)
import {
  PencilSimple, Trash, Plus, ChatCircleDots,
  CaretLeft, CaretRight,
  ChartLineUp,
  Smiley, SmileySad, SmileyMeh, Notebook, WarningCircle, Question, X,
  ArrowsClockwise, LinkSimple, BabyCarriage, MagicWand, Watch as WatchIcone
} from "@phosphor-icons/react";

// DnD
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { AnimatePresence, motion } from "framer-motion";
import CarteCourse from "../CarteCourse";
import { meteoDuJour, couleurWbgt, lectureChaleur, type MeteoJour, type ProfilChaleur } from "../meteoJour";
import { chargeCourse, chargePrevue, chargeSeance } from "../charge";
import CarteBebe from "../CarteBebe";
import GrossesseRdv, { IconeGenre } from "../GrossesseRdv";
import { rdvDuPlanning, maGrossesse, superposerAdaptees, adapter, ROSE, ROSE_FOND, heureCourte, type RdvGrossesse, type Adaptable } from "../grossesse";
import AdapterSeance from "../AdapterSeance";
import DessinSeance, { useFtp } from "../DessinSeance";
import Vignettes from "../Vignettes";
import NouvelleSeance from "../NouvelleSeance";
import VueMois from "./VueMois";
import EnvoyerMontre from "../EnvoyerMontre";
import { CarteDuJour, TuilesSemaine } from "../AccueilJour";
import { lireDessin } from "../dessin-seance";
import { ETAT, INTENSITE, IconeSport, SPORT_COULEUR, SPORT_NOM, alerteSeance, duree, etatSeance } from "../commun";

// ---------- HELPERS & STYLES (COHÉRENCE COACH) ----------

function fmtTime(h?: number | null) {
  if (h === undefined || h === null) return "";
  const H = Math.floor(h || 0);
  const M = Math.round(((h || 0) % 1) * 60);
  return `${H}h${String(M).padStart(2,"0")}`;
}

// ---------- TYPES ----------
type UserType = {
  id_auth: string; name: string; coach_code?: string; coach_id?: string; ordre: number | null; strava_athlete_id?: string | number | null; strava_athlete_id_txt?: string | null;
  partage_etat_coach?: boolean | null; partage_informe_le?: string | null;
};
type SessionType = { id: string; user_id: string; sport?: string; title?: string; planned_hour?: number; planned_inter?: string; intensity?: string; status?: string; rpe?: number | null; athlete_comment?: string | null; date: string; strava_activity_id?: string | number | null; strava_imported?: boolean | null; strava_distance?: number | null; strava_elevation?: number | null; strava_avg_hr?: number | null; strava_avg_watts?: number | null; strava_tss?: number | null; strava_trimp?: number | null; strava_hr_drift?: number | null; strava_time_in_zone?: number[] | null; strava_pace_100?: number | null; strava_swolf?: number | null; vu_coach?: boolean;
  // Mode grossesse (15/10/2026) : sa version adaptée, superposée à l'affichage (jamais écrite dans sessions).
  test?: string | null; timer_sequence?: unknown; } & Adaptable;
type AbsenceType = {
  id: string; user_id: string; date: string; type: string; name?: string | null;
  distance_km?: number | null; elevation_d_plus?: number | null; comment?: string | null; lieu_nom?: string | null; heure_depart?: string | null;
  rpe?: number | null; duration_hour?: number | null; status?: string | null;
  strava_activity_id?: string | number | null; strava_distance?: number | null; strava_elevation?: number | null; strava_avg_hr?: number | null; strava_avg_watts?: number | null;
  strava_tss?: number | null; strava_trimp?: number | null; strava_hr_drift?: number | null; strava_time_in_zone?: number[] | null; strava_pace_100?: number | null; strava_swolf?: number | null;
 temps_vise_h?: number | null; classement?: number | null; participants?: number | null; };
type WeeklyReviewType = {
  id?: string; week_start: string; rpe_life: number; comment: string;
  // Détails facultatifs (2026-09-25), de 1 = très bien à 5 = très difficile.
  fatigue?: number | null; sommeil?: number | null; stress?: number | null; jambes?: number | null;
  douleur?: boolean | null; douleur_zone?: string | null;
};

// Les quatre notes courtes du bilan, mêmes libellés que l'app
// (App-Coach, app/WeeklyReviewModal.tsx) : elles nourrissent l'état « ressenti ».
const DETAILS_BILAN = [
  { cle: "fatigue", label: "Fatigue", bas: "en forme", haut: "épuisé" },
  { cle: "sommeil", label: "Sommeil", bas: "excellent", haut: "très mauvais" },
  { cle: "stress", label: "Stress (boulot, vie)", bas: "serein", haut: "sous pression" },
  { cle: "jambes", label: "Jambes", bas: "fraîches", haut: "très lourdes" },
] as const;
type DetailBilan = typeof DETAILS_BILAN[number]["cle"];
type WeeklyThematicType = { user_id: string; week_start: string; thematic: string; }; // <<< AJOUTÉ

// ---------- COMPONENTS ----------

// 1. RPE GUIDE (Popover)
function RpeGuidePopover({ open, onClose }:{ open:boolean; onClose:()=>void }) {
    // Tableau de référence
    const rows = [
        { score: 10, label: "Maximal", desc: "Sprint final, nausée", bg: "bg-purple-100", text: "text-purple-900" },
        { score: 9, label: "Agonie", desc: "Tenable qqs secondes", bg: "bg-red-100", text: "text-red-900" },
        { score: 8, label: "Extrême", desc: "Impossible de parler", bg: "bg-red-50", text: "text-red-800" },
        { score: 7, label: "Très dur", desc: "Un mot à la fois", bg: "bg-orange-100", text: "text-orange-900" },
        { score: 6, label: "Dur", desc: "Quelques mots", bg: "bg-orange-50", text: "text-orange-800" },
        { score: 5, label: "Un peu dur", desc: "Conversation hachée", bg: "bg-amber-100", text: "text-amber-900" },
        { score: 4, label: "Moyen", desc: "On raconte l'essentiel", bg: "bg-amber-50", text: "text-amber-800" },
        { score: 3, label: "Facile (Z2)", desc: "Conversation facile", bg: "bg-emerald-100", text: "text-emerald-900" },
        { score: 2, label: "Très facile", desc: "Respiration nasale", bg: "bg-emerald-50", text: "text-emerald-800" },
        { score: 1, label: "Récup", desc: "Marche / Effort nul", bg: "bg-slate-100", text: "text-slate-700" },
    ];

    if(!open) return null;

    return (
        <div className="absolute top-full right-0 mt-2 z-50 w-72 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-3 py-2 border-b border-slate-100 text-xs font-bold text-slate-500 flex justify-between items-center">
                <span>Échelle RPE</span>
                <button onClick={onClose} className="p-1 hover:bg-slate-200 rounded"><X size={14}/></button>
            </div>
            <div className="max-h-[300px] overflow-y-auto">
                {rows.map(r => (
                    <div key={r.score} className="flex items-center text-xs border-b last:border-0 border-slate-50">
                        <div className={`w-8 py-2 text-center font-bold ${r.bg} ${r.text}`}>{r.score}</div>
                        <div className="flex-1 px-3 py-1.5">
                            <div className={`font-bold ${r.text}`}>{r.label}</div>
                            <div className="text-[10px] text-slate-500">{r.desc}</div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

// 2. MODALE "BILAN HEBDO" (Charge Vie Perso)
function WeeklyReviewModal({ open, onClose, weekStart, userId, initial, onSaved }: { open: boolean; onClose: ()=>void; weekStart: string; userId: string; initial: WeeklyReviewType | null; onSaved: (r: WeeklyReviewType)=>void; }) {
    const [rpe, setRpe] = useState<number>(initial?.rpe_life || 5);
    const [comment, setComment] = useState<string>(initial?.comment || "");
    const [details, setDetails] = useState<Partial<Record<DetailBilan, number | null>>>({});
    const [douleur, setDouleur] = useState(false);
    const [douleurZone, setDouleurZone] = useState("");
    const [loading, setLoading] = useState(false);
    const [vuLe, setVuLe] = useState<string | null>(null);

    // « Vu par ton coach » : marqué automatiquement quand il ouvre ta fiche.
    useEffect(() => {
        setVuLe(null);
        if (!open || !initial?.id) return;
        supabase.from("vus_coach").select("vu_le").eq("objet", "bilan").eq("objet_id", initial.id).maybeSingle()
            .then(({ data }) => setVuLe(data?.vu_le ?? null));
    }, [open, initial?.id]);

    useEffect(() => {
        if(open) {
            setRpe(initial?.rpe_life || 5);
            setComment(initial?.comment || "");
            setDetails({ fatigue: initial?.fatigue ?? null, sommeil: initial?.sommeil ?? null, stress: initial?.stress ?? null, jambes: initial?.jambes ?? null });
            setDouleur(!!initial?.douleur);
            setDouleurZone(initial?.douleur_zone || "");
        }
    }, [open, initial]);

    if(!open) return null;

    async function save() {
        setLoading(true);
        const payload = {
            user_id: userId, week_start: weekStart, rpe_life: rpe, comment: comment,
            ...details,
            douleur, douleur_zone: douleur ? (douleurZone.trim() || null) : null,
        };
        const { error } = await supabase.from("weekly_reviews").upsert(payload, { onConflict: "user_id, week_start" });
        setLoading(false);
        if(error) prevenir(error.message);
        else {
            onSaved(payload as WeeklyReviewType);
            onClose();
        }
    }

    return (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
            <div className="relative w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white rounded-2xl shadow-xl p-6 space-y-4">
                <div className="text-center">
                    <h3 className="text-lg font-bold text-slate-800">Bilan Hebdomadaire</h3>
                    <p className="text-xs text-slate-500">Comment s'est passée ta semaine (hors sport) ?</p>
                    {vuLe && <p className="text-xs font-bold text-emerald-600 mt-1">✓ Vu par ton coach le {new Date(vuLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</p>}
                </div>

                {/* Selecteur Smiley/Note */}
                <div className="flex justify-between px-2">
                    {[1,3,5,7,9].map(n => {
                        const selected = rpe === n || rpe === n+1; // Simplification visuelle
                        return (
                            <button key={n} onClick={()=>setRpe(n)} className={`flex flex-col items-center gap-1 transition ${rpe === n ? "scale-110 opacity-100" : "opacity-40"}`}>
                                {n <= 2 ? <Smiley size={32} className="text-emerald-500" weight="fill"/> : 
                                 n <= 6 ? <SmileyMeh size={32} className="text-amber-500" weight="fill"/> : 
                                 <SmileySad size={32} className="text-rose-500" weight="fill"/>}
                                <span className="text-xs font-bold text-slate-600">{n}</span>
                            </button>
                        )
                    })}
                </div>
                <div className="text-center text-sm font-bold text-slate-700 border-b border-slate-100 pb-2">
                    Note : {rpe}/9
                </div>

                <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-500">En détail (facultatif)</p>
                    {DETAILS_BILAN.map(d => (
                        <div key={d.cle}>
                            <div className="flex justify-between text-xs mb-1">
                                <span className="font-semibold text-slate-700">{d.label}</span>
                                <span className="text-slate-400">1 {d.bas} · 5 {d.haut}</span>
                            </div>
                            <div className="flex gap-1.5">
                                {[1,2,3,4,5].map(n => {
                                    const choisi = details[d.cle] === n;
                                    return (
                                        <button key={n} type="button"
                                            onClick={() => setDetails(x => ({ ...x, [d.cle]: choisi ? null : n }))}
                                            className={`flex-1 py-1.5 rounded-md text-sm font-bold border transition ${choisi ? "bg-emerald-600 border-emerald-600 text-white" : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"}`}>
                                            {n}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                    <label className="flex items-center justify-between pt-1 text-sm font-semibold text-slate-700">
                        Une douleur cette semaine ?
                        <input type="checkbox" checked={douleur} onChange={e => setDouleur(e.target.checked)} className="h-5 w-5 accent-rose-500" />
                    </label>
                    {douleur && (
                        <input value={douleurZone} onChange={e => setDouleurZone(e.target.value)} placeholder="Où ? (ex. mollet gauche)"
                            className="w-full rounded-lg border border-rose-200 bg-rose-50 p-2 text-sm outline-none focus:ring-2 focus:ring-rose-200" />
                    )}
                </div>

                <label className="block text-sm text-slate-700">
                    Commentaire (Boulot, Stress, Sommeil...)
                    <textarea value={comment} onChange={e=>setComment(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2 min-h-[80px] focus:ring-2 focus:ring-emerald-200 outline-none"/>
                </label>

                <div className="flex gap-2 pt-2">
                    <button onClick={onClose} className="flex-1 py-2 rounded-lg bg-slate-100 text-slate-700 font-medium">Annuler</button>
                    <button onClick={save} disabled={loading} className="flex-1 py-2 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700">{loading?"...":"Enregistrer"}</button>
                </div>
            </div>
        </div>
    );
}

// 3. MODALE VALIDATION (Avec Aide RPE)
function ValidateModal({ open, onClose, onSaved, initial, stravaConnected, onSynced, grossesse = false, onAdaptee }:{ open: boolean; onClose: ()=>void; onSaved: (s: SessionType)=>void; initial: SessionType | null; stravaConnected: boolean; onSynced: ()=>void; grossesse?: boolean; onAdaptee?: ()=>void; }) {
  // Mode grossesse (15/10/2026) : « Adapter » crée SA version (couche privée) ; le coach garde la sienne.
  const [adapterOuvert, setAdapterOuvert] = useState(false);
  const [voirOriginal, setVoirOriginal] = useState(false);
  const [status, setStatus] = useState<string>(initial?.status || "");
  const [syncOpen, setSyncOpen] = useState(false);
  const [montre, setMontre] = useState(false);
  // Changer le nom ou les consignes de sa séance, comme le crayon de l'app (24/12/2026).
  const [crayon, setCrayon] = useState(false);
  const [titre, setTitre] = useState(initial?.title ?? "");
  const [consignes, setConsignes] = useState(initial?.planned_inter ?? "");
  const [syncMode, setSyncMode] = useState<"sync" | "merge">("sync");
  const [rpe, setRpe] = useState<number | null>(initial?.rpe ?? null);
  const [comment, setComment] = useState<string>(initial?.athlete_comment || "");
  const [hours, setHours] = useState<number>(Math.floor(initial?.planned_hour || 0));
  const [minutes, setMinutes] = useState<number>(Math.round(((initial?.planned_hour || 0) % 1) * 60));
  const [loading, setLoading] = useState(false);
  const [showRpeHelp, setShowRpeHelp] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStatus(initial?.status || "");
    setRpe(initial?.rpe ?? null);
    setComment(initial?.athlete_comment || "");
    const ph = initial?.planned_hour || 0;
    setHours(Math.floor(ph));
    setMinutes(Math.round((ph % 1) * 60));
    setShowRpeHelp(false);
    setVoirOriginal(false);
    setCrayon(false); setTitre(initial?.title ?? ""); setConsignes(initial?.planned_inter ?? "");
  }, [open, initial]);

  const ftpDessin = useFtp(initial?.user_id, initial?.sport);
  if (!open || !initial) return null;
  const isDone = initial.status === "valide";

  async function revenir() {
    if (!initial || !await demander("Revenir à la séance du coach ?")) return;
    try { await adapter(initial.id, "retirer"); onAdaptee?.(); }
    catch (e) { prevenir("Oups : " + (e as Error).message); }
  }

  // Fermer avec une note ou un mot pas enregistrés : on demande d'abord (24/12/2026, comme l'app).
  async function fermer() {
    const change = rpe !== (initial!.rpe ?? null) || comment !== (initial!.athlete_comment || "")
      || (crayon && (titre !== (initial!.title ?? "") || consignes !== (initial!.planned_inter ?? "")));
    if (change && !await demander("Fermer sans enregistrer ?\nCe que tu as noté sera perdu.", "Fermer", true)) return;
    onClose();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      // Statut et durée : écrits seulement s'ils ont changé (19/10/2026). Une fiche
      // ouverte avant l'arrivée de la sortie renvoyait « prévue » et la durée prévue
      // par-dessus la séance que Strava ou la montre venait de valider.
      const duree = hours + minutes / 60;
      const dureeChangee = Math.abs(duree - Number(initial!.planned_hour ?? 0)) > 1 / 120;
      const payload: Partial<SessionType> = {
        ...((status || null) !== (initial!.status || null) ? { status } : {}),
        rpe,
        athlete_comment: comment,
        // Séance adaptée (grossesse, 15/10/2026) : la durée prévue du coach reste la sienne ;
        // seule la durée RÉELLE (séance faite) est enregistrée. Jamais title ni planned_inter.
        ...(crayon && !initial!.adaptee && titre.trim() !== (initial!.title ?? "") ? { title: titre.trim() } : {}),
        ...(crayon && !initial!.adaptee && consignes !== (initial!.planned_inter ?? "") ? { planned_inter: consignes.trim() } : {}),
        ...(dureeChangee && (!initial!.adaptee || status === "valide") ? { planned_hour: duree } : {}),
      };
      const { data, error } = await supabase.from("sessions").update(payload).eq("id", initial!.id).select().single();
      if (error) throw error;
      if (data) onSaved(data as SessionType);
    } catch (err:any) {
      prevenir("Erreur: " + (err?.message || "inconnue"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={fermer} />
          <form onSubmit={submit} className="relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white shadow-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <span className="w-2 h-6 bg-emerald-500 rounded-full shrink-0"/> <span className="flex-1 min-w-0 truncate">{initial.title || SPORT_NOM[initial.sport ?? ""] || "Séance"}</span>
                {!isDone && !initial.adaptee && !initial.test && (
                  <button type="button" aria-label="Modifier la séance" aria-pressed={crayon} onClick={() => setCrayon((v) => !v)} className={`w-9 h-9 rounded-full grid place-items-center ${crayon ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}><PencilSimple size={16} weight="bold"/></button>
                )}
            </h3>
            {crayon && (
              <div className="space-y-2">
                <input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Nom de la séance" aria-label="Nom de la séance" className="w-full rounded-lg border border-slate-200 p-2 bg-slate-50 font-bold focus:bg-white" />
                <textarea value={consignes} onChange={(e) => setConsignes(e.target.value)} placeholder="Ce qu'il faut faire" aria-label="Ce qu'il faut faire" className="w-full rounded-lg border border-slate-200 p-2 min-h-[110px] bg-slate-50 focus:bg-white" />
              </div>
            )}

            {!isDone && <Vignettes seance={initial} />}
            {/* Séance de vélo pas encore faite : la lancer sur le home-trainer (31/10/2026) */}
            {initial.sport === "Vélo" && initial.status !== "valide" && (
              <a href={`/home-trainer?seance=${initial.id}`} className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-extrabold text-white hover:bg-blue-500">🚴 Faire sur le home-trainer</a>
            )}

            {/* Grossesse (15/10/2026) : SA version, avec la bascule vers celle du coach */}
            {initial.adaptee && (() => {
              const o = voirOriginal ? initial.original : null;
              const titre = (o ? o.title : initial.title) || initial.sport;
              const duree = o ? o.planned_hour : initial.planned_hour;
              return (
                <div className="flex overflow-hidden rounded-2xl border border-pink-200 bg-white shadow-sm">
                  <div className="w-1 shrink-0" style={{ background: ROSE }} />
                  <div className="flex-1 p-3.5">
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <MagicWand size={16} weight="bold" color={ROSE} />
                      <span className="flex-1 text-[11px] font-extrabold uppercase tracking-wide" style={{ color: ROSE }}>{voirOriginal ? "Version du coach" : "Ta version"}</span>
                      <button type="button" onClick={() => setVoirOriginal((v) => !v)} className="text-[11.5px] font-extrabold text-slate-400 hover:text-slate-600">{voirOriginal ? "La mienne" : "Celle du coach"}</button>
                    </div>
                    <div className="text-sm font-bold text-slate-800">{titre}{duree ? ` · ${fmtTime(duree)}` : ""}</div>
                    {!voirOriginal && !!initial.changements?.length && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {initial.changements.map((c, i) => (
                          <span key={i} className="rounded-full bg-pink-50 px-2.5 py-1 text-[11.5px] font-bold text-pink-800">{c}</span>
                        ))}
                      </div>
                    )}
                    {(o ? o.planned_inter : initial.planned_inter) && (
                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">{o ? o.planned_inter : initial.planned_inter}</p>
                    )}
                    {!isDone && (
                      <button type="button" onClick={revenir} className="mt-2.5 text-xs font-extrabold text-slate-400 hover:text-slate-600">Revenir à celle du coach</button>
                    )}
                  </div>
                </div>
              );
            })()}
            {!isDone && !initial.adaptee && !initial.test && lireDessin((initial as { workout_text?: string | null }).workout_text).length >= 2 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <DessinSeance texte={initial.planned_inter || ""} workoutText={(initial as { workout_text?: string | null }).workout_text} ftp={ftpDessin} />
              </div>
            )}
            {/* Pas de dessin (renfo, salle, texte libre) : les consignes telles quelles */}
            {!crayon && !isDone && !initial.adaptee && !!initial.planned_inter?.trim() && (!!initial.test || lireDessin((initial as { workout_text?: string | null }).workout_text).length < 2) && (
              <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700 whitespace-pre-line">{initial.planned_inter}</p>
            )}
            {grossesse && !isDone && !initial.adaptee && !initial.test && (
              <div className="flex justify-center">
                <button type="button" onClick={() => setAdapterOuvert(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-4 py-2 text-[13.5px] font-black hover:bg-pink-100" style={{ color: ROSE }}>
                  <MagicWand size={16} weight="bold" /> Adapter
                </button>
              </div>
            )}
            
            <div className="grid grid-cols-2 gap-4">
              <label className="text-sm font-bold text-slate-700">Statut
                <select value={status} onChange={(e)=>setStatus(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50 focus:bg-white transition">
                  <option value="">À faire</option>
                  <option value="valide">✅ Faite</option>
                  <option value="non_valide">❌ Pas faite</option>
                </select>
              </label>
              
              <div className="relative">
                  <label className="text-sm font-bold text-slate-700 flex justify-between items-center">
                      RPE
                      <button type="button" onClick={()=>setShowRpeHelp(!showRpeHelp)} className="text-emerald-600 hover:bg-emerald-50 p-0.5 rounded"><Question size={16} weight="bold"/></button>
                  </label>
                  <input type="number" min={1} max={10} value={rpe ?? ""} onChange={(e)=>{ const n = e.target.value ? Number(e.target.value) : null; setRpe(n); if (n && !status) setStatus("valide"); }} className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50 focus:bg-white transition" placeholder="1–10"/>
                  
                  {/* POPUP AIDE RPE DANS LA MODALE */}
                  <RpeGuidePopover open={showRpeHelp} onClose={()=>setShowRpeHelp(false)} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="text-sm font-bold text-slate-700">Heures
                <select value={hours} onChange={(e)=>setHours(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50 focus:bg-white">
                  {Array.from({length:15}, (_,i)=> <option key={i} value={i}>{i} h</option>)}
                </select>
              </label>
              <label className="text-sm font-bold text-slate-700">Minutes
                <select value={minutes} onChange={(e)=>setMinutes(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50 focus:bg-white">
                  {Array.from({length:60}, (_,i)=>i).filter((m)=> m % 5 === 0 || m === minutes).map((m)=> <option key={m} value={m}>{String(m).padStart(2,"0")} min</option>)}
                </select>
              </label>
            </div>

            <label className="block text-sm font-bold text-slate-700">Mon commentaire
              <textarea value={comment} onChange={(e)=>setComment(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2 min-h-[90px] bg-slate-50 focus:bg-white transition" placeholder="Sensations, douleurs..."/>
            </label>

            {/* Données Strava — si la séance vient de Strava */}
            <StravaMetrics data={initial} />
            {initial?.id && initial.status === "valide" && (
              <a href={`/seance/${initial.id}`} className="inline-block text-sm font-bold text-blue-600 hover:underline">Analyse détaillée →</a>
            )}

            {/* Comme l'app : une séance à faire, écrite, d'un sport que la montre sait guider. */}
            {!isDone && !initial.strava_activity_id && ["Run", "Trail", "Vélo", "Natation"].includes(initial.sport ?? "") && !!initial.planned_inter?.trim() && (
              <button type="button" onClick={() => setMontre(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-cyan-200 bg-cyan-50 text-cyan-800 font-bold hover:bg-cyan-100">
                <WatchIcone size={16}/> {(initial as { intervals_pushed_at?: string | null }).intervals_pushed_at ? "Renvoyer sur ma montre" : "Envoyer sur ma montre"}
              </button>
            )}

            {/* Une séance à venir n'a pas encore de sortie à relier (22/12/2026) */}
            {stravaConnected && !initial!.strava_activity_id && (initial!.date ?? "") <= new Date().toLocaleDateString("sv-SE") && (
              <button type="button" onClick={() => { setSyncMode("sync"); setSyncOpen(true); }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-orange-300 bg-orange-50 text-orange-600 font-bold hover:bg-orange-100">
                <ArrowsClockwise size={16}/> Relier ma sortie Strava
              </button>
            )}
            {stravaConnected && initial!.strava_imported && initial!.strava_activity_id && (
              <button type="button" onClick={() => { setSyncMode("merge"); setSyncOpen(true); }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-orange-300 bg-orange-50 text-orange-600 font-bold hover:bg-orange-100">
                <LinkSimple size={16}/> Rattacher à une séance planifiée
              </button>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={fermer} className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-medium hover:bg-slate-50">Annuler</button>
              <button disabled={loading} className="px-6 py-2 rounded-lg text-white bg-emerald-600 hover:bg-emerald-700 font-bold shadow-md shadow-emerald-200">
                {loading ? "..." : "Valider"}
              </button>
            </div>
          </form>
        </div>
      )}
      {montre && <EnvoyerMontre seance={initial} onFermer={(envoyee) => { setMontre(false); if (envoyee) onSynced(); }} />}
      <StravaSyncDialog
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        athleteId={initial?.user_id ?? ""}
        session={initial ? { id: initial.id, title: initial.title } : null}
        mode={syncMode}
        onDone={() => { setSyncOpen(false); onSynced(); }}
      />
      <AdapterSeance open={adapterOuvert} sessionId={initial?.id ?? null} onClose={() => setAdapterOuvert(false)} onFait={() => onAdaptee?.()} />
    </>
  );
}

// Couleurs des sports (mêmes que l'app).
const COULEUR_SPORT: Record<string, string> = { "Vélo": "#7c3aed", "Run": "#2563eb", "Natation": "#06b6d4", "Renfo": "#f59e0b", "Muscu": "#f59e0b", "Mobilité": "#14b8a6", "Trail": "#16a34a", "Autre": "#64748b" };

// ---------- Modal Absence
// Échelle d'effort 1→10 (mêmes couleurs que l'app).
const EFFORT = ["#64748b", "#10b981", "#22c55e", "#84cc16", "#eab308", "#f59e0b", "#f97316", "#ef4444", "#dc2626", "#7c3aed"];
const chronoTexte = (heures: number) => {
  const t = Math.round(heures * 3600);
  return t >= 3600 ? `${Math.floor(t / 3600)}h${String(Math.floor((t % 3600) / 60)).padStart(2, "0")}` : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
const chronoChamps = (heures?: number | null) => {
  if (!heures) return { h: "", m: "", s: "" };
  const t = Math.round(heures * 3600);
  return { h: String(Math.floor(t / 3600)), m: String(Math.floor((t % 3600) / 60)), s: String(t % 60).padStart(2, "0") };
};
function AbsenceModal({ open, onClose, onSaved, onDeleted, initial, athleteId, date }:{ open: boolean; onClose: ()=>void; onSaved: (a: AbsenceType, isEdit: boolean)=>void; onDeleted: (id: string)=>void; initial?: AbsenceType | null; athleteId: string; date: string; }) {
  const isEdit = !!initial;
  // Supprimer en deux touches dans la fenêtre, sans la boîte grise du navigateur.
  const [confirmer, setConfirmer] = useState(false);
  const [erreurSuppr, setErreurSuppr] = useState("");
  const [type, setType] = useState<string>(initial?.type || "off");
  const [name, setName] = useState<string>(initial?.name || "");
  const [distance, setDistance] = useState<string>(initial?.distance_km?.toString() || "");
  const [elev, setElev] = useState<string>(initial?.elevation_d_plus?.toString() || "");
  // Lieu et heure de départ : pour la prévision météo du plan « course au chaud ».
  const [lieu, setLieu] = useState<string>(initial?.lieu_nom || "");
  const [heure, setHeure] = useState<string>(initial?.heure_depart || "");
  const [comment, setComment] = useState<string>(initial?.comment || "");
  const [rpe, setRpe] = useState<string>(initial?.rpe != null ? String(initial.rpe) : "");
  const [chrono, setChrono] = useState<{ h: string; m: string; s: string }>(() => chronoChamps(initial?.duration_hour));
  const [syncCourse, setSyncCourse] = useState(false);   // forcer le lien avec l'activité Strava
  const [status, setStatus] = useState<string>(initial?.status || "");
  const [rang, setRang] = useState<string>(initial?.classement != null ? String(initial.classement) : "");
  const [total, setTotal] = useState<string>(initial?.participants != null ? String(initial.participants) : "");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setType(initial.type || "off"); setName(initial.name || ""); setDistance(initial.distance_km?.toString() || ""); setElev(initial.elevation_d_plus?.toString() || ""); setLieu(initial.lieu_nom || ""); setHeure(initial.heure_depart || ""); setComment(initial.comment || ""); setRpe(initial.rpe != null ? String(initial.rpe) : "");
      setChrono(chronoChamps(initial.duration_hour));
      // Reliée à Strava : la course a été courue jusqu'au bout, sauf avis contraire.
      setStatus(initial.status || (initial.strava_activity_id ? "finisher" : ""));
      setRang(initial.classement != null ? String(initial.classement) : ""); setTotal(initial.participants != null ? String(initial.participants) : "");
    } else {
      setType("off"); setName(""); setDistance(""); setElev(""); setLieu(""); setHeure(""); setComment(""); setRpe(""); setChrono(chronoChamps(null)); setStatus("");
    }
  }, [open, initial]);

  if (!open) return null;
  // Course passée (ou déjà reliée à Strava) : on demande le résultat ; avant, seulement le plan.
  const passee = !!initial?.strava_activity_id || (initial?.date || date) <= new Date().toLocaleDateString("sv-SE");
  const sec = (Number(chrono.h) || 0) * 3600 + (Number(chrono.m) || 0) * 60 + (Number(chrono.s) || 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const duration_hour = type === "competition" && sec ? sec / 3600 : null;
    const rpeNum = type === "competition" && rpe ? Number(rpe) : null;
    const payload: any = { user_id: athleteId, date, type, name: name || null, distance_km: distance ? Number(distance) : null, elevation_d_plus: elev ? Number(elev) : null, comment: comment || null, rpe: rpeNum, duration_hour, status: type === "competition" ? (status || null) : null };
    if (type === "competition") {
      // Avant la course, le chrono saisi est le temps VISÉ, gardé à part (le lien
      // Strava remplace ensuite duration_hour par le vrai temps). Après : le classement.
      if (!passee) payload.temps_vise_h = duration_hour;
      payload.classement = rang ? Number(rang) : null;
      payload.participants = total ? Number(total) : null;
      payload.heure_depart = /^\d{1,2}[:h]\d{2}$/.test(heure.trim()) ? heure.trim().replace("h", ":").padStart(5, "0") : null;
      payload.lieu_nom = lieu.trim() || null; payload.lieu_lat = null; payload.lieu_lng = null;
      if (lieu.trim()) {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(lieu.trim())}&count=1&language=fr&format=json`).then((x) => x.json()).catch(() => null);
        const g = r?.results?.[0];
        if (g) { payload.lieu_nom = g.name; payload.lieu_lat = g.latitude; payload.lieu_lng = g.longitude; }
      }
    }

    try {
      let data: any, error: any;
      if (isEdit) ({ data, error } = await supabase.from("absences_competitions").update(payload).eq("id", initial!.id).select().single());
      else ({ data, error } = await supabase.from("absences_competitions").insert(payload).select().single());
      if (error) throw error;
      if (data) onSaved(data as AbsenceType, isEdit);
    } catch (err: any) { prevenir("Erreur: " + (err?.message || "inconnue")); } finally { setLoading(false); }
  }

  async function del() {
    if (!isEdit) return;
    if (!confirmer) { setConfirmer(true); return; }
    const { error } = await supabase.from("absences_competitions").delete().eq("id", initial!.id);
    if (error) { setErreurSuppr(`Pas supprimée : ${error.message}`); return; }
    setConfirmer(false);
    onDeleted(initial!.id);
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <form onSubmit={submit} className="relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white shadow-2xl p-6 space-y-4">
        <h3 className="text-lg font-bold text-slate-800">{type === "competition" ? (isEdit && name ? name : "Ma course") : "Repos"}</h3>
        <div className="grid grid-cols-2 gap-2">
          {([["competition", "🏁 Course"], ["off", "💤 Repos"]] as const).map(([v, lb]) => (
            <button key={v} type="button" onClick={() => setType(v)} className={`py-2.5 rounded-xl border font-bold text-sm ${type === v ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 bg-slate-50 text-slate-500"}`}>{lb}</button>
          ))}
        </div>
        {type === "competition" ? (
          <>
            {isEdit && !passee && <a href={`/course?id=${initial!.id}`} className="block rounded-xl bg-orange-700/10 py-3 text-center font-extrabold text-orange-700 hover:bg-orange-700/15">Mon plan de course</a>}
            <label className="block text-sm font-bold text-slate-700">Nom de la course <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex : 10 km de la Marine" className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm text-slate-600">Distance (km) <input value={distance} onChange={(e) => setDistance(e.target.value.replace(",", "."))} inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50" /></label>
              <label className="text-sm text-slate-600">Dénivelé (m) <input value={elev} onChange={(e) => setElev(e.target.value)} inputMode="numeric" placeholder="0" className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50" /></label>
              <label className="text-sm text-slate-600">Ville du départ <input value={lieu} onChange={(e) => setLieu(e.target.value)} placeholder="Ex : Toulon" className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50" /></label>
              <label className="text-sm text-slate-600">Heure <input value={heure} onChange={(e) => setHeure(e.target.value)} placeholder="09:00" className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50" /></label>
            </div>
            <div>
              <div className="text-sm font-bold text-slate-700">{passee ? "Ton temps" : "Temps visé"}</div>
              <div className="mt-1 flex items-center gap-2">
                {(["h", "m", "s"] as const).map((k) => (
                  <label key={k} className="flex items-center gap-1 text-sm text-slate-500"><input value={chrono[k]} onChange={(e) => setChrono({ ...chrono, [k]: e.target.value.replace(/[^0-9]/g, "").slice(0, 2) })} inputMode="numeric" placeholder="0" className="w-14 rounded-lg border border-slate-200 p-2 bg-slate-50 text-center font-bold text-slate-800" />{k === "h" ? "h" : k === "m" ? "min" : "s"}</label>
                ))}
              </div>
            </div>
            {passee && initial?.temps_vise_h ? <div className="text-sm text-slate-500">Ton objectif : {chronoTexte(initial.temps_vise_h)}</div> : null}
            {passee && (
              <>
                <div>
                  <div className="text-sm font-bold text-slate-700">Ta place (facultatif)</div>
                  <div className="mt-1 flex items-center gap-2 text-sm text-slate-500">
                    <input value={rang} onChange={(e) => setRang(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" placeholder="12" className="w-20 rounded-lg border border-slate-200 p-2 bg-slate-50 text-center font-bold text-slate-800" />sur
                    <input value={total} onChange={(e) => setTotal(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" placeholder="340" className="w-20 rounded-lg border border-slate-200 p-2 bg-slate-50 text-center font-bold text-slate-800" />
                  </div>
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-700">Ton effort</div>
                  <div className="mt-1 flex gap-1">
                    {EFFORT.map((c, i) => { const n = i + 1, on = Number(rpe) === n; return (
                      <button key={n} type="button" onClick={() => setRpe(String(n))} className="flex-1 aspect-square max-w-[34px] rounded-lg text-xs font-extrabold transition" style={{ background: on ? c : c + "22", color: on ? "#fff" : c, transform: on ? "scale(1.15)" : undefined }}>{n}</button>
                    ); })}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setStatus("finisher")} className={`py-2.5 rounded-xl border font-bold text-sm ${status === "finisher" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-500"}`}>Terminée</button>
                  <button type="button" onClick={() => setStatus("dnf")} className={`py-2.5 rounded-xl border font-bold text-sm ${status === "dnf" ? "border-rose-500 bg-rose-50 text-rose-700" : "border-slate-200 bg-slate-50 text-slate-500"}`}>Abandon</button>
                </div>
              </>
            )}
            <label className="block text-sm font-bold text-slate-700">{passee ? "Un mot sur ta course" : "Ton objectif"} <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={passee ? "Facultatif" : "Ex : moins de 40 min (facultatif)"} className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50 min-h-[60px]" /></label>

            {isEdit && passee && (
              <button type="button" onClick={() => setSyncCourse(true)} className="w-full rounded-xl bg-orange-50 py-2 text-sm font-bold text-orange-600 hover:bg-orange-100">
                ⟳ {initial?.strava_activity_id ? "Changer l'activité Strava" : "Retrouver mon activité Strava"}
              </button>
            )}

            {/* Données Strava — affichées si la course vient de Strava */}
            <StravaMetrics data={initial} />
          </>
        ) : (
          <label className="block text-sm font-bold text-slate-700">Pourquoi ? <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ex : vacances, fatigue (facultatif)" className="mt-1 w-full rounded-lg border border-slate-200 p-2 bg-slate-50 min-h-[60px]" /></label>
        )}
        <div className="flex justify-between pt-2">
          {isEdit ? (
            <span className="flex items-center gap-2">
              <button type="button" onClick={del} className={`px-3 py-2 rounded-lg font-bold text-sm flex items-center gap-1.5 ${confirmer ? "bg-rose-600 text-white" : "text-rose-600 border border-rose-100 hover:bg-rose-50"}`}><Trash size={18}/>{confirmer ? "Oui, supprimer" : null}</button>
              {confirmer && <button type="button" onClick={() => setConfirmer(false)} className="text-sm font-bold text-slate-500">Non</button>}
              {erreurSuppr && <span className="text-xs font-bold text-rose-600">{erreurSuppr}</span>}
            </span>
          ) : <span/>}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700">Annuler</button>
            <button disabled={loading} className="px-4 py-2 rounded-lg text-white bg-emerald-600 hover:bg-emerald-700 font-bold">{loading?"...":isEdit?"Sauver":"Créer"}</button>
          </div>
        </div>
      </form>
      <StravaSyncDialog
        open={syncCourse}
        onClose={() => setSyncCourse(false)}
        athleteId={athleteId}
        cible="competition"
        session={initial ? { id: initial.id, title: initial.name || "Ma course" } : null}
        mode="sync"
        onDone={() => { setSyncCourse(false); onClose(); }}
      />
    </div>
  );
}

// ---------- Cards : les mêmes que le planning coach (refonte du 05/11/2026),
// bordure à la couleur du sport, état en pastille, toute la carte se touche.
const SessionCard = React.memo(function SessionCard({ s, onEdit, onDelete }:{ s: SessionType; onEdit: ()=>void; onDelete: ()=>void; }) {
  const auj = dayjs().format("YYYY-MM-DD");
  const e = ETAT[etatSeance(s, auj)];
  const alerte = alerteSeance(s);
  const t = INTENSITE[s.intensity ?? "moyenne"];
  return (
    <div role="button" tabIndex={0} onClick={onEdit} onKeyDown={(ev) => { if (ev.key === "Enter") onEdit(); }} title="Ouvrir, valider ou modifier"
      className={`group relative w-full text-left rounded-xl bg-white p-2 flex flex-col gap-1 border cursor-pointer transition hover:shadow-md ${alerte ? "border-red-200" : "border-slate-200"}`}
      style={{ borderLeft: `5px solid ${SPORT_COULEUR[s.sport ?? "Autre"] ?? "#64748b"}` }}>
      <button onClick={(ev) => { ev.stopPropagation(); onDelete(); }} aria-label="Supprimer" title="Supprimer"
        className="absolute top-1.5 right-1.5 p-1 rounded-md text-slate-300 opacity-0 group-hover:opacity-100 hover:text-rose-600 hover:bg-rose-50"><Trash size={14}/></button>
      <span className="pr-3 text-[13.5px] font-extrabold leading-tight text-slate-800 line-clamp-2 break-words">{s.title || SPORT_NOM[s.sport ?? "Autre"] || "Séance"}</span>
      <span className="flex items-center gap-1 text-xs font-semibold text-slate-500"><IconeSport sport={s.sport} size={13} /><span className="truncate">{[duree(s.planned_hour), t?.nom.toLowerCase()].filter(Boolean).join(" · ")}</span></span>
      <span className="flex flex-wrap items-center gap-1">
        <span className="text-[11px] font-extrabold rounded-full px-2 py-0.5" style={{ background: e.fond, color: e.couleur }}>{e.nom}</span>
        {s.adaptee && (
          <span title="Ta version adaptée" className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-black" style={{ background: ROSE_FOND, color: ROSE }}>
            <MagicWand size={10} weight="bold" /> adaptée
          </span>
        )}
        {s.status === "valide" && s.rpe == null && <span className="text-[11px] font-extrabold rounded-full px-2 py-0.5 bg-amber-100 text-amber-700">Ton ressenti ?</span>}
        {alerte && <WarningCircle size={15} weight="fill" className="text-red-500" />}
      </span>
      {s.planned_inter && s.status !== "valide" && (
        <span className="text-[11.5px] leading-snug text-slate-500 whitespace-pre-line line-clamp-4">{s.planned_inter}</span>
      )}
      {(s.rpe != null || s.athlete_comment) && (
        <span className={`text-xs leading-snug ${alerte === "douleur" ? "text-red-700 font-semibold" : "text-slate-600"}`}>
          {s.rpe != null && <b>{s.rpe}/10 </b>}
          {s.athlete_comment && <i className="line-clamp-3 [overflow-wrap:anywhere]">« {s.athlete_comment} »</i>}
          {s.vu_coach && <span className="block text-[11px] font-bold text-green-600" title="Vu par ton coach">✓ vu par ton coach</span>}
        </span>
      )}
    </div>
  );
});

const AbsenceCard = React.memo(function AbsenceCard({ a, onEdit }:{ a: AbsenceType; onEdit: () => void; }) {
  const isComp = a.type === "competition";
  if (isComp) return <CarteCourse a={a} onClick={onEdit} />;
  let cls = "bg-slate-50 border-slate-200 text-slate-500";
  if (isComp) {
    if (a.status === "finisher") cls = "bg-emerald-50 border-emerald-200 text-emerald-800";
    else if (a.status === "dnf") cls = "bg-rose-50 border-rose-200 text-rose-800";
    else cls = "bg-amber-50 border-amber-200 text-amber-800";
  }
  const title = isComp ? "Compétition" : "Repos / Off";

  return (
    <div className={`rounded-xl border shadow-sm p-3 mb-2 overflow-hidden ${cls}`}>
      <div className="flex items-start justify-between gap-2 mb-1">
        <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide">{title}</span>
        <button onClick={onEdit} className="opacity-50 hover:opacity-100"><PencilSimple size={14}/></button>
      </div>
      {isComp && (
        <div className="text-xs space-y-1">
          {a.name && <div className="font-bold text-sm">{a.name}</div>}
          <div className="opacity-80">
              {a.distance_km ? `${a.distance_km}km` : ""}{a.distance_km && a.elevation_d_plus ? " • " : ""}{a.elevation_d_plus ? `${a.elevation_d_plus}d+` : ""}
          </div>
          {(a.duration_hour || a.rpe) && <div className="opacity-80"> {fmtTime(a.duration_hour)} {a.rpe ? `• RPE ${a.rpe}` : ""} </div>}
        </div>
      )}
      {!isComp && a.comment && <div className="text-xs italic mt-1 opacity-80">"{a.comment}"</div>}
    </div>
  );
});

// ---------- CALENDRIER THÉMATIQUE (LECTURE SEULE)
function AthleteThematicCalendar({ athleteId, onWeekClick }:{ athleteId: string; onWeekClick?: (week_start: string) => void; }) {
    const [monthOffset, setMonthOffset] = useState(0);
    const [thematics, setThematics] = useState<WeeklyThematicType[]>([]);
    const [races, setRaces] = useState<AbsenceType[]>([]);
    const [sessions, setSessions] = useState<SessionType[]>([]);

    const [loading, setLoading] = useState(false);

    const currentMonth = useMemo(() => dayjs().add(monthOffset, "month").startOf("month"), [monthOffset]);
    const calendarStart = useMemo(() => currentMonth.startOf("week"), [currentMonth]);
    const numWeeks = useMemo(() => {
        const end = currentMonth.endOf("month").endOf("week");
        return end.diff(calendarStart, 'week') + 1;
    }, [currentMonth, calendarStart]);
    const weeks = useMemo(() => Array.from({ length: numWeeks }, (_, i) => calendarStart.add(i, "week")), [numWeeks, calendarStart]);
    const weeksKeys = useMemo(() => weeks.map(w => w.startOf("isoWeek").format("YYYY-MM-DD")), [weeks]);

    // Charger les données
    useEffect(() => {
        if (!athleteId) return;
        const monthStart = calendarStart.format("YYYY-MM-DD");
        const monthEnd = calendarStart.add(numWeeks, "week").add(6, "day").format("YYYY-MM-DD");

        setLoading(true);
        Promise.all([
            supabase.from("weekly_thematics").select("week_start, thematic").eq("user_id", athleteId).gte("week_start", monthStart).lte("week_start", monthEnd),
            supabase.from("absences_competitions").select("date, name, type, duration_hour, rpe, status").eq("user_id", athleteId).eq("type", "competition").gte("date", monthStart).lte("date", monthEnd),
            supabase.from("sessions").select("id, date, planned_hour, intensity, rpe, status").eq("user_id", athleteId).gte("date", monthStart).lte("date", monthEnd),
        ]).then(async ([thematicsRes, racesRes, sessionsRes]) => {
            // Filtrage des entrées nulles
            setThematics((thematicsRes.data?.filter(t => t) || []) as WeeklyThematicType[]);
            setRaces((racesRes.data || []) as AbsenceType[]);
            // Grossesse (15/10/2026) : SA version (durée, intensité) superposée.
            const ss = (sessionsRes.data || []) as SessionType[];
            setSessions(await superposerAdaptees(ss).catch(() => ss));
            setLoading(false);
        }).catch(err => {
            console.error("Erreur chargement calendrier thématique:", err);
            setLoading(false);
        });
    }, [athleteId, calendarStart, numWeeks]);

    // Calculer la charge par semaine (IC et Heures).
    // Une seule charge partout (charge.ts) : le réel pour le fait, une estimation pour ce qui reste à venir.
    const weeklyMetrics = useMemo(() => {
        const metrics: Record<string, { load: number, hours: number }> = {};
        for(const key of weeksKeys) metrics[key] = { load: 0, hours: 0 };

        sessions.forEach(s => {
            const weekStart = dayjs(s.date).startOf('isoWeek').format("YYYY-MM-DD");
            if (metrics[weekStart]) {
                metrics[weekStart].hours += s.planned_hour || 0;
                // Réel pour le fait ; prévu (estimé) seulement pour ce qui reste à venir.
                metrics[weekStart].load += s.status === "valide" ? chargeSeance(s) : s.date >= dayjs().format("YYYY-MM-DD") ? chargePrevue(s) : 0;
            }
        });
        races.forEach(r => {
            const weekStart = dayjs(r.date).startOf('isoWeek').format("YYYY-MM-DD");
            if (metrics[weekStart] && r.duration_hour) {
                metrics[weekStart].hours += r.duration_hour;
                metrics[weekStart].load += chargeCourse(r);
            }
        });
        return metrics;
    }, [sessions, races, weeksKeys]);

    const getThematic = useCallback((week_start: string) => {
        return thematics.find(t => t.week_start === week_start)?.thematic || "";
    }, [thematics]);

    const getRace = useCallback((week_start: string) => {
        const weekEnd = dayjs(week_start).add(6, 'day').format('YYYY-MM-DD');
        return races.find(r => dayjs(r.date).isBetween(dayjs(week_start).subtract(1, 'day'), dayjs(weekEnd).add(1, 'day'), 'day')) || null;
    }, [races]);

    const isCurrentWeek = (week_start: string) => dayjs(week_start).isSame(dayjs(), 'week');

    return (
        <div className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm mb-4">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2"><ChartLineUp size={20} className="text-blue-600"/> Mon Plan Général</h3>
                <div className="flex items-center bg-slate-100 rounded-full p-1 gap-2 border border-slate-200">
                    <button onClick={() => setMonthOffset(m => m - 1)} className="p-1.5 rounded-full hover:bg-white hover:shadow-sm transition"><CaretLeft size={18}/></button>
                    <div className="text-sm font-bold text-slate-700 w-32 text-center">{currentMonth.format("MMMM YYYY").toUpperCase()}</div>
                    <button onClick={() => setMonthOffset(m => m + 1)} className="p-1.5 rounded-full hover:bg-white hover:shadow-sm transition"><CaretRight size={18}/></button>
                </div>
            </div>

            {loading ? (
                <div className="text-slate-400 text-sm italic py-4 text-center">Chargement...</div>
            ) : (
                <div className="grid grid-cols-7 gap-2">
                    {weeksKeys.map((week_start) => {
                        const thematic = getThematic(week_start);
                        const race = getRace(week_start);
                        const isCurrent = isCurrentWeek(week_start);
                        const metrics = weeklyMetrics[week_start];
                        const displayRaceName = race?.name;
                        
                        let baseClasses = 'bg-slate-50 border-slate-200';
                        let textClasses = 'text-slate-500';
                        if (isCurrent) { baseClasses = 'bg-blue-100 border-blue-400 shadow-md'; textClasses = 'text-blue-800'; }
                        else if (thematic) { baseClasses = 'bg-emerald-50 border-emerald-200'; textClasses = 'text-emerald-800'; }
                        else if (displayRaceName) { baseClasses = 'bg-amber-50 border-amber-200'; textClasses = 'text-amber-800'; }


                        return (
                            <div key={week_start}
                                onClick={() => onWeekClick?.(week_start)}
                                className={`group relative flex flex-col justify-between h-20 p-2 rounded-lg transition-all border ${baseClasses} ${onWeekClick ? "cursor-pointer hover:shadow-md hover:brightness-95" : "cursor-default"}`}>
                                
                                <div className={`text-xs font-bold ${textClasses}`}>
                                    S{dayjs(week_start).isoWeek()}
                                </div>

                                <div className={`text-[11px] font-medium leading-tight mt-0.5 truncate ${textClasses}`}>
                                    {thematic || displayRaceName || "—"} 
                                </div>
                                
                                {/* AFFICHAGE DE L'INDICE DE CHARGE (IC) & HEURES */}
                                {metrics && metrics.hours > 0 && (
                                    <div className={`mt-0.5 flex justify-between text-[10px] font-semibold p-0.5 rounded-full ${isCurrent ? 'text-blue-900' : 'text-slate-600'} `}>
                                        <span>{fmtTime(metrics.hours)}</span>
                                    </div>
                                )}

                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}


// ---------- Athlete Metrics (VMA / FTP)
function paceFromKmh(kmh: number) {
  if (!kmh || kmh <= 0) return "—";
  const minPerKm = 60 / kmh;
  const totalSec = Math.round(minPerKm * 60);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2,"0")}/km`;
}
const PCTS = [60,70,80,85,90,95,100,110,120,130];

function AthleteMetrics({ athleteId }: { athleteId: string }) {
  const [vma, setVma] = React.useState<string>("");
  const [ftp, setFtp] = React.useState<string>("");
  const [loading, setLoading] = React.useState(false);
  const [ouvert, setOuvert] = React.useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("athlete_metrics").select("vma_kmh, ftp_w").eq("user_id", athleteId).single();
      if (data) { setVma(data.vma_kmh ? String(data.vma_kmh) : ""); setFtp(data.ftp_w ? String(data.ftp_w) : ""); }
    })();
  }, [athleteId]);

  async function save() {
    setLoading(true);
    const payload = { user_id: athleteId, vma_kmh: vma ? Number(vma) : null, ftp_w: ftp ? Number(ftp) : null, updated_at: new Date().toISOString() };
    const { error } = await supabase.from("athlete_metrics").upsert(payload, { onConflict: "user_id" });
    setLoading(false);
    if (error) prevenir(error.message);
  }
  const vmaNum = vma ? Number(vma) : null;
  const ftpNum = ftp ? Number(ftp) : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700 space-y-3 shadow-sm">
      <button onClick={() => setOuvert((o) => !o)} className="w-full flex items-center justify-between gap-2 text-left">
        <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">Mes repères</span>
        <span className="text-sm font-extrabold text-slate-700">{[vmaNum ? `VMA ${String(vmaNum).replace(".", ",")}` : "", ftpNum ? `FTP ${ftpNum} W` : ""].filter(Boolean).join(" · ") || "À renseigner"} <span className="text-slate-400">{ouvert ? "▴" : "▾"}</span></span>
      </button>
      {ouvert && <>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[10px] uppercase font-bold text-slate-500">VMA (km/h)<input type="number" step="0.1" value={vma} onChange={e=>setVma(e.target.value)} className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-sm"/></label>
        <label className="text-[10px] uppercase font-bold text-slate-500">FTP (w)<input type="number" value={ftp} onChange={e=>setFtp(e.target.value)} className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-sm"/></label>
      </div>
      <button onClick={save} disabled={loading} className="w-full py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wide">{loading ? "..." : "Sauvegarder"}</button>
      {(vmaNum || ftpNum) && (
        <table className="w-full text-xs border-collapse mt-2">
          <thead><tr><th className="border-b text-left py-1 text-slate-400">%</th><th className="border-b text-center text-slate-400">Allure</th><th className="border-b text-center text-slate-400">Watt</th></tr></thead>
          <tbody>{PCTS.map(pct => { const frac = pct/100; return (<tr key={pct}><td className="py-0.5 font-bold text-slate-600">{pct}%</td><td className="py-0.5 text-center text-slate-500">{vmaNum ? paceFromKmh(vmaNum*frac) : "-"}</td><td className="py-0.5 text-center text-slate-500">{ftpNum ? Math.round(ftpNum*frac) + "w" : "-"}</td></tr>); })}</tbody>
        </table>
      )}
      </>}
    </div>
  );
}


// ---------- Main page
function AthletePage() {
  const router = useRouter();
  const [athlete, setAthlete] = useState<UserType | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  // La vue Mois, comme l'app (24/12/2026) : le mois affiché, ou null pour la semaine.
  const [mois, setMois] = useState<dayjs.Dayjs | null>(null);
  const weekStart = useMemo(() => dayjs().startOf("week").add(weekOffset, "week"), [weekOffset]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => weekStart.add(i, "day")), [weekStart]);

  const [sessions, setSessions] = useState<SessionType[]>([]);
  // La semaine d'aujourd'hui, pour la carte du jour : elle reste quand on regarde une autre semaine.
  const [semaineDuJour, setSemaineDuJour] = useState<SessionType[]>([]);
  const majSeances = useCallback((f: (l: SessionType[]) => SessionType[]) => { setSessions(f); setSemaineDuJour(f); }, []);
  const [absences, setAbsences] = useState<AbsenceType[]>([]);
  const [weeklyReview, setWeeklyReview] = useState<WeeklyReviewType | null>(null);
  // La semaine du binôme (comme dans l'app) : ses séances, à copier dans son plan.
  const [partner, setPartner] = useState<{ nom: string; seances: SessionType[] }>({ nom: "", seances: [] });
  // Mode grossesse (15/10/2026) : ses rendez-vous (et ceux du duo s'il partage),
  // à part des séances : ils ne comptent dans aucune statistique.
  const [rdvs, setRdvs] = useState<RdvGrossesse[]>([]);
  const [grossesseActive, setGrossesseActive] = useState(false);
  const [rdvOuvert, setRdvOuvert] = useState<{ rdv: RdvGrossesse | null; lecture: boolean; jour: string } | null>(null);

  const [validateOpen, setValidateOpen] = useState(false);
  const [currentSession, setCurrentSession] = useState<SessionType | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [absenceOpen, setAbsenceOpen] = useState(false);
  const [ajout, setAjout] = useState<string | null>(null);   // le jour où ajouter une séance
  const [absenceDate, setAbsenceDate] = useState<string>(dayjs().format("YYYY-MM-DD"));
  const [editAbsence, setEditAbsence] = useState<AbsenceType | null>(null);
  
  // Etat pour la modale bilan
  const [reviewOpen, setReviewOpen] = useState(false);

  const [, setPrevWeekLoad] = useState<number>(0);
  const [nextRaceText, setNextRaceText] = useState<string>("");
  // La météo du jour, en discret dans l'en-tête : à la ville de « Mon voyage »,
  // sinon au départ de la dernière sortie en extérieur.
  const [meteo, setMeteo] = useState<MeteoJour | null>(null);
  // Touchée, la ligne dit ce que la chaleur du jour change pour TOI (même texte que l'app).
  const [lignesChaleur, setLignesChaleur] = useState<string[] | null>(null);
  async function ouvrirChaleur() {
    if (!meteo || !athlete?.id_auth) return;
    const [{ data: m }, { data: c }] = await Promise.all([
      supabase.from("modele_fc").select("c, w_opt, valide").eq("user_id", athlete.id_auth).eq("sport", "course").maybeSingle(),
      supabase.from("chaleur_athlete").select("acclimatation").eq("user_id", athlete.id_auth).maybeSingle(),
    ]);
    const p: ProfilChaleur = m ? { c: Number(m.c), wOpt: Number(m.w_opt ?? 13), valide: !!m.valide } : null;
    setLignesChaleur(lectureChaleur(meteo, p, Number(c?.acclimatation ?? 0)));
  }
  useEffect(() => {
    const u = athlete as (UserType & { ville_lat?: number | null; ville_lng?: number | null }) | null;
    if (!u?.id_auth) return;
    (async () => {
      let lat = Number(u.ville_lat), lng = Number(u.ville_lng);
      if (!u.ville_lat || !u.ville_lng) {
        const { data } = await supabase.from("activites").select("depart_lat, depart_lng").eq("user_id", u.id_auth)
          .not("depart_lat", "is", null).order("jour", { ascending: false }).limit(1).maybeSingle();
        if (!data) { setMeteo(null); return; }
        lat = Number(data.depart_lat); lng = Number(data.depart_lng);
      }
      setMeteo(await meteoDuJour(lat, lng));
    })();
  }, [athlete]);

  // RPE Help state global (header)
  const [showRpeHelp, setShowRpeHelp] = useState(false);

  // Boot
  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) { router.push("/login"); return; }
      const { data: user } = await supabase.from("users").select("*, strava_athlete_id_txt:strava_athlete_id::text").eq("id_auth", session.user.id).single();
      setAthlete(user as UserType);
    })();
  }, [router]);

  // Load Data
  useEffect(() => {
    let annule = false;   // une semaine quittée avant sa réponse n'écrase pas la suivante
    (async () => {
      if (!athlete?.id_auth) return;
      const start = weekStart.format("YYYY-MM-DD");
      const end = weekStart.add(6, "day").format("YYYY-MM-DD");
      const pid = (athlete as UserType & { partner_id?: string | null }).partner_id;

      const [{ data: sess, error: souci }, { data: vus }, { data: abs }, { data: ps }, { data: pu }, rdv, { data: review }] = await Promise.all([
        supabase.from("sessions").select("*").eq("user_id", athlete.id_auth).gte("date", start).lte("date", end),
        // « Vu par ton coach » : marqué automatiquement quand il ouvre ta fiche.
        supabase.from("vus_coach").select("objet_id").eq("athlete_id", athlete.id_auth).eq("objet", "seance"),
        supabase.from("absences_competitions").select("*").eq("user_id", athlete.id_auth).gte("date", start).lte("date", end),
        pid ? supabase.from("sessions").select("id, sport, title, planned_hour, status, date, planned_inter, intensity").eq("user_id", pid).gte("date", start).lte("date", end).order("date") : Promise.resolve({ data: null }),
        pid ? supabase.from("users").select("name").eq("id_auth", pid).maybeSingle() : Promise.resolve({ data: null }),
        rdvDuPlanning([athlete.id_auth, pid], start, end).catch(() => []),
        supabase.from("weekly_reviews").select("id, rpe_life, comment, fatigue, sommeil, stress, jambes, douleur, douleur_zone").eq("user_id", athlete.id_auth).eq("week_start", start).maybeSingle(),
      ]);
      if (annule || souci) return;   // hors réseau : on garde ce qui est à l'écran
      const vuIds = new Set((vus || []).map((v: any) => v.objet_id));
      // Grossesse (15/10/2026) : SA version des séances, superposée (et celle du duo s'il voit).
      const [miennes, duo] = await Promise.all([
        superposerAdaptees((sess || []) as SessionType[]).catch(() => (sess || []) as SessionType[]),
        superposerAdaptees((ps || []) as SessionType[]).catch(() => (ps || []) as SessionType[]),
      ]);
      if (annule) return;
      const chargees = miennes.map((x) => ({ ...x, vu_coach: vuIds.has(x.id) }));
      setSessions(chargees);
      if (start === dayjs().startOf("week").format("YYYY-MM-DD")) setSemaineDuJour(chargees);

      setAbsences((abs || []) as AbsenceType[]);
      setPartner({ nom: (pu?.name || "").split(" ")[0], seances: duo });
      setRdvs(rdv);
      setWeeklyReview(review as WeeklyReviewType);
    })();
    return () => { annule = true; };
  }, [athlete?.id_auth, weekStart, refreshTick]);

  // Ma grossesse active ? (pour le bouton d'ajout d'un rendez-vous)
  useEffect(() => {
    if (!athlete?.id_auth) return;
    maGrossesse(athlete.id_auth).then((g) => setGrossesseActive(!!g?.active)).catch(() => {});
  }, [athlete?.id_auth]);

  // Prev load + race
  useEffect(() => {
    (async () => {
      if (!athlete?.id_auth) return;
      const prevStart = weekStart.add(-7, "day").format("YYYY-MM-DD");
      const prevEnd = weekStart.add(-1, "day").format("YYYY-MM-DD");
      const { data: prevSessions } = await supabase.from("sessions").select("planned_hour,rpe,status").eq("user_id", athlete.id_auth).gte("date", prevStart).lte("date", prevEnd);
      const loadSessions = (prevSessions || []).reduce((acc, s) => acc + chargeSeance(s), 0);
      setPrevWeekLoad(loadSessions); 

      const base = weekStart.startOf("day");
      const { data: nextComp } = await supabase.from("absences_competitions").select("date,type").eq("user_id", athlete.id_auth).eq("type", "competition").gte("date", base.format("YYYY-MM-DD")).order("date", { ascending: true }).limit(1);
      if (nextComp && nextComp.length) {
        const d = dayjs(nextComp[0].date).startOf("day");
        if (d.isSame(base, "week")) setNextRaceText("cette semaine");
        else {
          const diffDays = d.diff(base, "day");
          const weeks = Math.floor(diffDays / 7) + (diffDays % 7 > 0 ? 1 : 0);
          setNextRaceText(`dans ${weeks} sem.`);
        }
      } else setNextRaceText("-");
    })();
  }, [athlete?.id_auth, weekStart]);

  async function connectStrava() {
    if (!athlete?.id_auth) return;
    // L'URL vient du serveur : il y signe le `state` qui dit à quel compte
    // rattacher Strava (App-Coach, supabase/functions/_shared/strava-state.ts).
    const { data, error } = await supabase.functions.invoke("strava-connect", { body: { web: true } });
    if (error || !data?.url) { prevenir("La connexion Strava a échoué, réessaie."); return; }
    window.location.href = data.url;
  }

  async function disconnectStrava() {
    if (!athlete?.id_auth) return;
    if (!await demander("Déconnecter Strava ? La synchronisation automatique sera désactivée.")) return;
    await supabase.from("users").update({
      strava_athlete_id: null,
      strava_access_token: null,
      strava_refresh_token: null,
      strava_token_expires_at: null,
    }).eq("id_auth", athlete.id_auth);
    setAthlete((prev) => prev ? { ...prev, strava_athlete_id: null } : prev);
  }

  // Gestion du retour OAuth Strava (?strava=success&athlete=... ou ?strava=error&reason=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const strava = params.get("strava");
    if (!strava) return;
    if (strava === "success") {
      const name = params.get("athlete") || "";
      prevenir(name ? `Strava connecté ✅\nCompte lié : ${name}\n\nSi ce n'est pas ton compte, déconnecte Strava et reconnecte-toi.` : "Strava connecté ✅");
    } else {
      const reason = params.get("reason");
      if (reason === "athlete_taken") {
        prevenir("Ce compte Strava est déjà associé à un autre utilisateur de l'app.");
      } else if (reason === "access_denied") {
        prevenir("Connexion Strava annulée.");
      } else {
        prevenir("La connexion Strava a échoué, réessaie.");
      }
    }
    // Nettoie l'URL pour éviter re-trigger au refresh
    window.history.replaceState({}, "", window.location.pathname);
    // Re-fetch athlete pour récupérer strava_athlete_id à jour
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) return;
      const { data: user } = await supabase.from("users").select("*, strava_athlete_id_txt:strava_athlete_id::text").eq("id_auth", session.user.id).single();
      if (user) setAthlete(user as UserType);
    })();
  }, []);

  // DnD
  const dayId = (d: dayjs.Dayjs) => d.format("YYYY-MM-DD");
  const sessionsByDay = useMemo(() => {
    const map: Record<string, SessionType[]> = {};
    weekDays.forEach(d => { map[dayId(d)] = []; });
    sessions.forEach(s => { if (map[s.date]) map[s.date].push(s); });
    return map;
  }, [sessions, weekDays]);
  const absencesByDay = useMemo(() => {
    const map: Record<string, AbsenceType[]> = {};
    weekDays.forEach(d => { map[dayId(d)] = []; });
    absences.forEach(a => { if (map[a.date]) map[a.date].push(a); });
    return map;
  }, [absences, weekDays]);

  const rdvsByDay = useMemo(() => {
    const map: Record<string, RdvGrossesse[]> = {};
    rdvs.forEach(r => { (map[r.jour] ||= []).push(r); });
    return map;
  }, [rdvs]);

  const onDragEnd = useCallback(async (result: DropResult) => {
    const { destination, draggableId } = result;
    if (!destination) return;
    const destDate = destination.droppableId;
    if ((absencesByDay[destDate] || []).length > 0) return;
    const avant = result.source.droppableId;
    majSeances(prev => prev.map(s => s.id === draggableId ? { ...s, date: destDate } : s));
    const { error } = await supabase.from("sessions").update({ date: destDate }).eq("id", draggableId);
    if (error) { majSeances(prev => prev.map(s => s.id === draggableId ? { ...s, date: avant } : s)); prevenir("Pas déplacée. Vérifie ta connexion et réessaie."); }
  }, [absencesByDay, majSeances]);

 const stats = useMemo(() => {
    const total = sessions.length;
    const validated = sessions.filter(s => s.status === "valide").length;

    // Comme l'app : séances et courses ; le fait, c'est ce qui est validé.
    const heuresDe = (l: { planned_hour?: number | null; duration_hour?: number | null }[]) => l.reduce((acc, x) => acc + (Number(x.planned_hour) || Number(x.duration_hour) || 0), 0);
    const time = heuresDe([...sessions, ...absences]);
    const timeDone = heuresDe([...sessions, ...absences].filter((x) => x.status === "valide"));
    // Les km ne s'additionnent pas entre sports : ceux à pied, sinon ceux à vélo.
    const kmDe = (sports: string[]) => sessions.reduce((acc, s) => acc + (s.status === "valide" && sports.includes(s.sport ?? "") ? Number(s.strava_distance) || 0 : 0), 0);
    const kmPied = kmDe(["Run", "Trail"]), km = kmPied || kmDe(["Vélo"]);

    // Une seule charge partout (charge.ts) : ressenti × heures, fait seulement.
    const loadSessions = sessions.reduce((acc, s) => acc + chargeSeance(s), 0);
    const loadCompetitions = absences.filter(a => a.type === "competition").reduce((acc, a) => acc + chargeCourse(a), 0);

    return { total, validated, time, timeDone, km, kmLibelle: kmPied ? "km à pied" : "km vélo", load: loadSessions + loadCompetitions };
  }, [sessions, absences]);

  return (
    <div className="min-h-screen text-slate-800">
      <PartageCoachInfo athlete={athlete} />
      {lignesChaleur && meteo && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" onClick={() => setLignesChaleur(null)}>
          <div className="absolute inset-0 bg-black/40" />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-lg font-black text-slate-800 mb-2">Indice chaleur : {meteo.wbgt}</div>
            {lignesChaleur.map((t, i) => <p key={i} className={`text-sm leading-6 ${i ? "mt-2 text-slate-600" : "text-slate-400"}`}>{t}</p>)}
            <button onClick={() => setLignesChaleur(null)} className="mt-4 w-full rounded-xl bg-blue-600 py-2.5 font-bold text-white">Compris</button>
          </div>
        </div>
      )}
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-md shadow-sm">
        <div className="px-4 lg:px-7 py-3 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex items-center gap-3">
             <div className="text-lg font-extrabold text-slate-800 hidden sm:block">Bonjour {athlete?.name?.split(" ")[0]}</div>
             {meteo && <button onClick={ouvrirChaleur} className="text-xs font-semibold text-slate-400 hidden md:block hover:text-slate-600">Aujourd&apos;hui {meteo.t}° · <span className="font-bold" style={{ color: couleurWbgt(meteo.wbgt) }}>indice chaleur {meteo.wbgt} ⓘ</span></button>}
          </div>
          
          <div className="flex items-center bg-slate-100 rounded-full p-1 gap-2 border border-slate-200">
            <button aria-label="Avant" onClick={() => (mois ? setMois(mois.subtract(1, "month")) : setWeekOffset(w => w - 1))} className="p-1.5 rounded-full hover:bg-white hover:shadow-sm transition"><CaretLeft size={18}/></button>
            <div className="text-sm font-bold text-slate-700 w-32 text-center first-letter:uppercase">{mois ? mois.format("MMMM YYYY") : <>S{weekStart.isoWeek()} • {weekStart.format("DD MMM")}</>}</div>
            <button aria-label="Après" onClick={() => (mois ? setMois(mois.add(1, "month")) : setWeekOffset(w => w + 1))} className="p-1.5 rounded-full hover:bg-white hover:shadow-sm transition"><CaretRight size={18}/></button>
          </div>
          <div className="flex rounded-full border border-slate-200 bg-slate-100 p-1 text-sm font-bold">
            {(["Semaine", "Mois"] as const).map((nom) => {
              const actif = (nom === "Mois") === !!mois;
              return <button key={nom} aria-pressed={actif} onClick={() => { if (!actif) setMois(nom === "Mois" ? weekStart.add(3, "day").startOf("month") : null); }}
                className={`rounded-full px-3 py-1 transition ${actif ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"}`}>{nom}</button>;
            })}
          </div>

          <div className="flex items-center gap-2">
            {/* Aide RPE Global */}
            <div className="relative">
                <button onClick={()=>setShowRpeHelp(!showRpeHelp)} className={`p-2 rounded-lg transition ${showRpeHelp ? "bg-blue-100 text-blue-700" : "text-slate-400 hover:text-blue-600 hover:bg-slate-50"}`} title="Aide RPE">
                    <Question size={20} weight="bold"/>
                </button>
                <RpeGuidePopover open={showRpeHelp} onClose={()=>setShowRpeHelp(false)} />
            </div>
            {athlete?.strava_athlete_id ? (
              <>
                <button
                  onClick={disconnectStrava}
                  title={`Strava lié (athlete ${athlete.strava_athlete_id_txt ?? athlete.strava_athlete_id}) — cliquer pour déconnecter`}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold"
                >
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-500"/> Strava
                </button>
                {(() => {
                  const scope = (athlete as { strava_scope?: string | null }).strava_scope;
                  return !scope?.includes("profile:read_all") ? (
                    <button
                      onClick={connectStrava}
                      title="Reconnecte Strava pour débloquer l'analyse par zones de fréquence cardiaque"
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 text-xs font-bold"
                    >
                      ⚠ Reconnecter
                    </button>
                  ) : null;
                })()}
              </>
            ) : (
              <button
                onClick={connectStrava}
                title="Lier mon compte Strava"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200 text-xs font-bold"
              >
                Lier Strava
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="px-4 lg:px-7 py-5 grid grid-cols-12 gap-5">
        
        {/* Sidebar */}
        <section className="col-span-12 2xl:col-span-10">
          {/* Rien tant qu'il n'y a ni grossesse visible ni surprise déclenchée */}
          <CarteBebe userId={athlete?.id_auth} partnerId={(athlete as UserType & { partner_id?: string | null } | null)?.partner_id} />

          {/* Le haut de l'accueil, comme l'app (22/12/2026) : la séance du jour, puis les chiffres de la semaine affichée. */}
          {athlete && (
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-stretch">
              {semaineDuJour.some((x) => x.date === dayjs().format("YYYY-MM-DD") || (x.date > dayjs().format("YYYY-MM-DD") && x.status !== "valide")) && (
                <div className="w-full lg:w-[460px] lg:shrink-0"><CarteDuJour seances={semaineDuJour} onOuvrir={(x) => { setCurrentSession(x); setValidateOpen(true); }} /></div>
              )}
              {stats.total > 0 && (
                <div className="min-w-0 flex-1 lg:max-w-[460px]">
                  <TuilesSemaine faites={stats.validated} total={stats.total} heures={stats.time} heuresFaites={stats.timeDone} charge={stats.load}
                    km={!(athlete as UserType & { mode_discret?: boolean | null }).mode_discret && stats.km > 0 ? stats.km : null} kmLibelle={stats.kmLibelle} />
                </div>
              )}
            </div>
          )}

          {mois && athlete ? (
            <VueMois athleteId={athlete.id_auth} mois={mois} relire={refreshTick}
              onSeance={(s) => { setCurrentSession(s as unknown as SessionType); setValidateOpen(true); }}
              onAbsence={(a) => { setAbsenceDate(a.date); setEditAbsence(a as unknown as AbsenceType); setAbsenceOpen(true); }}
              onAjouter={setAjout}
              onSemaine={(j) => { setWeekOffset(dayjs(j).startOf("week").diff(dayjs().startOf("week"), "week")); setMois(null); }} />
          ) : (<>
          <DragDropContext onDragEnd={onDragEnd}>
            <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
              {weekDays.map((d) => {
                const iso = d.format("YYYY-MM-DD");
                const isToday = iso === dayjs().format("YYYY-MM-DD");
                const daySessions = sessionsByDay[iso] || [];
                const dayAbs = absencesByDay[iso] || [];
                const blocked = dayAbs.length > 0;
                const dayRdv = rdvsByDay[iso] || [];
                
                return (
                  <Droppable droppableId={iso} key={iso}>
                    {(provided, snapshot) => (
                      <div ref={provided.innerRef} {...provided.droppableProps}
                        className={`rounded-xl border p-2 min-h-[220px] flex flex-col transition-colors 
                        ${isToday ? "bg-blue-50/50 border-blue-200 ring-1 ring-blue-100" : "bg-white border-slate-200"}
                        ${snapshot.isDraggingOver && !blocked ? "bg-emerald-50 ring-2 ring-emerald-200" : ""}
                        ${blocked ? "opacity-90 bg-slate-50" : ""}`}>
                        
                        <div className="flex items-center justify-between mb-2 px-1">
                          <div className={`text-xs font-bold uppercase ${isToday ? "text-blue-700" : "text-slate-400"}`}>{d.format("ddd DD")}</div>
                          <button
                            onClick={() => setAjout(iso)}
                            className="text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 rounded p-1 transition" title="Ajouter" aria-label="Ajouter">
                            <Plus size={16}/>
                          </button>
                          {/* Mode grossesse (15/10/2026) : seulement si MA grossesse est active */}
                          {grossesseActive && (
                            <button
                              onClick={() => setRdvOuvert({ rdv: null, lecture: false, jour: iso })}
                              className="rounded p-1 transition hover:bg-pink-50" style={{ color: ROSE }} title="Suivi grossesse">
                              <BabyCarriage size={16}/>
                            </button>
                          )}
                        </div>

                        <div className="space-y-2 flex-1">
                          {dayRdv.map((r) => {
                            const mien = r.user_id === athlete?.id_auth;
                            return (
                              <button key={r.id} onClick={() => setRdvOuvert({ rdv: r, lecture: !mien, jour: iso })}
                                className="w-full flex items-center gap-1.5 rounded-lg border border-pink-200 px-2.5 py-1.5 text-left text-xs font-bold text-pink-800 hover:brightness-95"
                                style={{ background: ROSE_FOND }}>
                                <span className="shrink-0"><IconeGenre genre={r.genre} size={14} color={ROSE} /></span>
                                <span className="truncate">{r.titre}{r.heure ? ` · ${heureCourte(r.heure)}` : ""}{!mien && partner.nom ? ` (${partner.nom})` : ""}</span>
                              </button>
                            );
                          })}
                          {dayAbs.map((a) => (
                            <AbsenceCard key={a.id} a={a} onEdit={() => { setAbsenceDate(iso); setEditAbsence(a); setAbsenceOpen(true); }} />
                          ))}
                          {daySessions.map((s, idx) => (
                            <Draggable key={s.id} draggableId={s.id} index={idx}>
                              {(prov, snap) => (
                                <div ref={prov.innerRef} {...prov.draggableProps} {...prov.dragHandleProps} style={{...prov.draggableProps.style, opacity: snap.isDragging ? 0.8 : 1}}>
                                  <SessionCard
                                    s={s}
                                    onEdit={()=>{ setCurrentSession(s); setValidateOpen(true); }}
                                    onDelete={async ()=>{
                                      if (await demander("Supprimer cette séance ?")) {
                                        const { error } = await supabase.from("sessions").delete().eq("id", s.id);
                                        if (error) { prevenir("Pas supprimée. Vérifie ta connexion et réessaie."); return; }
                                        majSeances(prev => prev.filter(x => x.id !== s.id));
                                      }
                                    }}
                                  />
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                          {daySessions.length === 0 && dayAbs.length === 0 && dayRdv.length === 0 && !snapshot.isDraggingOver && (
                              <div className="h-full border-2 border-dashed border-slate-100 rounded-lg flex items-center justify-center opacity-50 mt-2">
                                  <span className="text-[10px] text-slate-300 font-medium">Repos</span>
                              </div>
                          )}
                        </div>
                      </div>
                    )}
                  </Droppable>
                );
              })}
            </div>
          </DragDropContext>

          {partner.seances.length > 0 && (
            <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-2 mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">
                <span className="text-slate-400">❤</span>
                <span className="flex-1">{partner.nom || "Ton binôme"} cette semaine</span>
                <span className="font-bold text-slate-400">{partner.seances.filter((x) => x.status === "valide").length}/{partner.seances.length}</span>
              </div>
              <div className="grid gap-x-6 md:grid-cols-2">
                {partner.seances.map((pe) => {
                  const col = COULEUR_SPORT[pe.sport || ""] || "#64748b";
                  const deja = sessions.some((x) => x.date === pe.date && x.sport === pe.sport);
                  return (
                    <div key={pe.id} className="flex items-center gap-2 py-1 text-[13px]">
                      <span className="w-9 text-[11px] font-bold uppercase text-slate-400">{dayjs(pe.date).format("ddd")}</span>
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: col }} />
                      <span className="truncate flex-1 font-semibold text-slate-600">{pe.title || pe.sport}{pe.planned_hour ? ` · ${fmtTime(pe.planned_hour)}` : ""}</span>
                      {pe.adaptee && <span title="Sa version adaptée" className="shrink-0" style={{ color: ROSE }}><MagicWand size={12} weight="bold" /></span>}
                      {pe.status === "valide" && <span className="text-emerald-500 text-xs">✓</span>}
                      {deja ? (
                        <span className="w-7 text-center text-xs text-rose-500" title="Aussi dans ton plan">❤</span>
                      ) : (
                        <button title="L'ajouter à ton plan" onClick={async () => {
                          // Séance adaptée du duo (grossesse, 15/10/2026) : on copie la version de SON coach, pour ne rien trahir.
                          const src = pe.original ? { ...pe, ...pe.original } : pe;
                          const { error } = await supabase.from("sessions").insert({ user_id: athlete!.id_auth, date: src.date, sport: src.sport || "Vélo", title: src.title || "", planned_hour: src.planned_hour ?? null, intensity: src.intensity || "basse", planned_inter: src.planned_inter || "", status: "planned" });
                          if (error) prevenir(error.message); else setRefreshTick((t) => t + 1);
                        }} className="w-7 h-6 rounded-md bg-slate-200 text-blue-600 font-black text-sm hover:bg-slate-300">+</button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </>)}

          <div className="mt-5">
          {athlete && (
            <AthleteThematicCalendar
              key={refreshTick}
              athleteId={athlete.id_auth}
              onWeekClick={(week_start) => {
                const offset = dayjs(week_start).startOf("isoWeek").diff(dayjs().startOf("isoWeek"), "week");
                setWeekOffset(offset);
              }}
            />
          )}
          </div>
        </section>

        {/* La semaine d'abord (05/11) ; ces cartes en dessous, à gauche sur très grand écran. */}
        <aside className="col-span-12 2xl:col-span-2 2xl:order-first grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-1 gap-4 items-start">
          {/* Bilan Hebdo (Nouveau) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between items-center mb-3">
                  <div className="text-xs font-bold uppercase text-slate-400 tracking-wider">Ma Semaine</div>
                  <button onClick={()=>setReviewOpen(true)} className="text-emerald-600 hover:bg-emerald-50 p-1 rounded transition"><Notebook size={18}/></button>
              </div>
              
              <div className="flex flex-col gap-2">
                  {/* Charge Vie */}
                  <button onClick={()=>setReviewOpen(true)} className={`flex items-center justify-between p-2 rounded-lg border transition hover:shadow-md ${weeklyReview ? "bg-white border-emerald-200" : "bg-white border-dashed border-slate-300"}`}>
                      <div className="flex items-center gap-2 text-slate-600"><Smiley size={16} weight="duotone"/> <span className="text-xs font-bold">Ma semaine hors sport</span></div>
                      {weeklyReview ? (
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${weeklyReview.rpe_life <= 3 ? "bg-emerald-100 text-emerald-700" : weeklyReview.rpe_life <= 6 ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"}`}>
                              {weeklyReview.rpe_life}/9
                          </span>
                      ) : (
                          <span className="text-[10px] text-slate-400 italic">Noter</span>
                      )}
                  </button>
              </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700 shadow-sm">
            <div className="text-xs font-bold uppercase text-slate-400 tracking-wider mb-2">Infos</div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span>Prochaine course</span> <span className="font-bold text-slate-900">{nextRaceText}</span></div>
            </div>
          </div>

          {athlete && <AthleteMetrics athleteId={athlete.id_auth} />}
        </aside>
      </div>

      {/* Modals */}
      <ValidateModal
        open={validateOpen}
        onClose={()=>setValidateOpen(false)}
        initial={currentSession}
        stravaConnected={!!athlete?.strava_athlete_id}
        onSynced={()=>{ setValidateOpen(false); setRefreshTick(t => t + 1); }}
        grossesse={grossesseActive && currentSession?.user_id === athlete?.id_auth}
        onAdaptee={()=>{ setValidateOpen(false); setRefreshTick(t => t + 1); }}
        onSaved={async (ss)=>{
          setValidateOpen(false);
          // La ligne relue en base est celle du coach : on y remet SA version (grossesse, 15/10/2026).
          const [o] = await superposerAdaptees([ss]).catch(() => [ss]);
          majSeances(prev => prev.map(x => x.id === ss.id ? { ...o, vu_coach: x.vu_coach } : x));
          if (mois) setRefreshTick((t) => t + 1);   // le mois a sa propre lecture
        }}
      />
      {athlete && ajout && (
        <NouvelleSeance athleteId={athlete.id_auth} date={ajout} onFermer={() => setAjout(null)}
          onAjoutee={() => { setAjout(null); setRefreshTick((t) => t + 1); }}
          onAutre={() => { setAbsenceDate(ajout); setEditAbsence(null); setAjout(null); setAbsenceOpen(true); }} />
      )}
      {athlete && (
        <>
            <AbsenceModal
                open={absenceOpen}
                onClose={()=>{ setAbsenceOpen(false); }}
                onDeleted={(id) => { setAbsenceOpen(false); setAbsences(prev => prev.filter(x => x.id !== id)); setRefreshTick((t) => t + 1); }}
                onSaved={(aa, isEdit)=>{
                    setAbsenceOpen(false);
                    if (isEdit) setAbsences(prev => prev.map(x => x.id === aa.id ? aa : x));
                    else setAbsences(prev => [...prev, aa]);
                    if (mois) setRefreshTick((t) => t + 1);
                }}
                initial={editAbsence}
                athleteId={athlete.id_auth}
                date={absenceDate}
            />
            <GrossesseRdv
                open={!!rdvOuvert}
                rdv={rdvOuvert?.rdv ?? null}
                lectureSeule={rdvOuvert?.lecture}
                nomAuteur={rdvOuvert?.lecture ? partner.nom : undefined}
                jourInitial={rdvOuvert?.jour ?? dayjs().format("YYYY-MM-DD")}
                userId={athlete.id_auth}
                onClose={() => setRdvOuvert(null)}
                onSaved={() => setRefreshTick(t => t + 1)}
            />
            <WeeklyReviewModal 
                open={reviewOpen} 
                onClose={()=>setReviewOpen(false)} 
                weekStart={weekStart.format("YYYY-MM-DD")} 
                userId={athlete.id_auth}
                initial={weeklyReview}
                onSaved={(r) => setWeeklyReview(r)}
            />
        </>
      )}
    </div>
  );
}

// Dans la coque commune (05/11/2026) : le menu de gauche porte Progrès,
// Home-trainer, Réglages et la déconnexion ; la semaine prend toute la largeur.
export default function Page() {
  return <AthletePage />;
}