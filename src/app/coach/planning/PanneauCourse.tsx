"use client";
// ─────────────────────────────────────────────────────────────────────────
// Une course dans le panneau de droite du planning coach (09/12/2026) : un
// clic sur la carte d'une course (absences_competitions, type « competition »)
// ouvre son résumé. Le temps, l'allure, la place, le ressenti, et surtout ce
// que l'athlète en a dit (une douleur doit sauter aux yeux du coach). Si une
// sortie Strava ou montre est reliée : ses chiffres, ses zones, son départ
// et sa fin. Les courses n'ont pas de courbes gardées (session_streams ne
// vaut que pour les séances), d'où pas de « Voir en grand ».
// ─────────────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from "react";
import Link from "next/link";
import dayjs from "dayjs";
import { X, MapPin, Clock, Warning } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";
import { alerteSeance } from "../../commun";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Course = Record<string, any>;

/** 1.338 h → 1h20'17" ; sous l'heure : 42'05". */
export const chronoCourse = (h: number) => {
  const t = Math.round(h * 3600), hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), ss = t % 60;
  return `${hh ? `${hh}h${String(mm).padStart(2, "0")}` : mm}'${String(ss).padStart(2, "0")}"`;
};
/** Allure moyenne en min/km (arrondie à la seconde AVANT de découper : jamais « 5:60 »). */
export const allureCourse = (h: number, km: number) => {
  const s = Math.round((h * 3600) / km);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
/** La place en mots simples, toujours positive (comme le souvenir de course de l'app). */
export function placeMots(c: number, n: number | null): string {
  if (c === 1) return "Première place.";
  if (c <= 3) return "Sur le podium.";
  if (!n || n < c) return c <= 10 ? "Dans les 10 premiers." : "";
  const p = c / n;
  return p <= 0.1 ? "Dans les 10 premiers %."
    : p <= 0.25 ? "Dans le premier quart."
    : p <= 0.5 ? "Dans la première moitié."
    : c < n ? `${n - c} personne${n - c > 1 ? "s" : ""} derrière.`
    : "Dernière place : le plus long moment sur le parcours.";
}
const STATUT: Record<string, { nom: string; couleur: string; fond: string }> = {
  finisher: { nom: "Arrivée", couleur: "#15803d", fond: "#dcfce7" },
  dnf: { nom: "Abandon", couleur: "#475569", fond: "#f1f5f9" },
  dns: { nom: "Pas au départ", couleur: "#475569", fond: "#f1f5f9" },
};

function Tuile({ valeur, unite, libelle }: { valeur: string; unite?: string; libelle: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-center min-w-0">
      <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 truncate">{libelle}</div>
      <div className="text-[19px] font-black text-slate-900 whitespace-nowrap">{valeur}{unite && <span className="text-xs font-bold text-slate-500">{unite}</span>}</div>
    </div>
  );
}

export default function PanneauCourse({ id, courses, onFermer }: { id: string; courses: Course[]; onFermer: () => void }) {
  const locale = courses.find((c) => c.id === id) ?? null;
  // Chaque réponse garde l'id de sa course : une course ouverte juste après ne montre jamais celles d'avant.
  const [ext, setExt] = useState<{ id: string; a: Course | null } | null>(null);
  const [lien, setLien] = useState<{ id: string; reliee: boolean; analyse: Course | null } | null>(null);
  useEffect(() => {
    if (!locale) supabase.from("absences_competitions").select("*").eq("id", id).maybeSingle().then(({ data }) => setExt({ id, a: data ?? null }));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = locale ?? (ext?.id === id ? ext.a : null);
  // La sortie reliée (Strava ou montre) et son analyse (départ, fin, météo), calculée côté serveur.
  useEffect(() => {
    let vivant = true;
    (async () => {
      const { data: act } = await supabase.from("activites").select("id").eq("competition_id", id).limit(1);
      if (!vivant) return;
      if (!act?.length) { setLien({ id, reliee: false, analyse: null }); return; }
      const { data: x } = await supabase.from("activite_analyse").select("*").eq("activite_id", act[0].id).maybeSingle();
      if (vivant) setLien({ id, reliee: true, analyse: x ?? null });
    })();
    return () => { vivant = false; };
  }, [id]);
  const reliee = lien?.id === id && lien.reliee;
  const analyse = lien?.id === id ? lien.analyse : null;
  if (!a) return <div className="text-slate-400 font-semibold">Chargement…</div>;

  const h = Number(a.duration_hour) || 0, km = Number(a.distance_km) || 0;
  const passee = a.date < dayjs().format("YYYY-MM-DD") || !!a.status || !!a.strava_activity_id;
  const statut = a.status ? STATUT[a.status] ?? { nom: a.status, couleur: "#475569", fond: "#f1f5f9" } : null;
  const douleur = alerteSeance({ athlete_comment: a.comment }) === "douleur";
  const avecSortie = !!a.strava_activity_id || reliee;
  const tiz = Array.isArray(a.strava_time_in_zone) && (a.strava_time_in_zone as number[]).some((z) => z > 0) ? (a.strava_time_in_zone as number[]) : null;
  const fin = analyse?.fin_pct != null ? Number(analyse.fin_pct) : null, dep = analyse?.depart_pct != null ? Number(analyse.depart_pct) : null;
  const phraseFin = fin == null ? null
    : fin <= -5 ? `Ralentissement de ${Math.round(-fin)} % sur la fin.`
    : fin < -2 ? `Léger ralentissement sur la fin (${Math.round(fin)} %).`
    : fin < 2 ? "Allure tenue jusqu'au bout."
    : `Fin plus rapide que le début (+${Math.round(fin)} %).`;
  const phraseDepart = dep != null && dep >= 3 ? `Départ un peu rapide : premier tiers ${Math.round(dep)} % plus rapide que la suite.` : null;
  const tuiles = [
    km > 0 ? <Tuile key="d" valeur={String(km).replace(".", ",")} unite=" km" libelle="Distance" /> : null,
    Number(a.elevation_d_plus) > 0 ? <Tuile key="dp" valeur={String(Math.round(a.elevation_d_plus))} unite=" m" libelle="D+" /> : null,
    passee && h > 0 && a.status !== "dnf" ? <Tuile key="t" valeur={chronoCourse(h)} libelle="Temps" /> : null,
    passee && h > 0 && km > 0 && a.status !== "dnf" ? <Tuile key="al" valeur={allureCourse(h, km)} unite="/km" libelle="Allure moy." /> : null,
    a.strava_avg_hr != null ? <Tuile key="fc" valeur={String(Math.round(a.strava_avg_hr))} libelle="Cœur moy." /> : null,
    a.strava_tss != null ? <Tuile key="ch" valeur={String(Math.round(a.strava_tss))} libelle="Charge" /> : null,
    a.strava_hr_drift != null && Math.abs(a.strava_hr_drift) <= 40 ? <Tuile key="der" valeur={`${a.strava_hr_drift > 0 ? "+" : ""}${String(a.strava_hr_drift).replace(".", ",")}`} unite=" %" libelle="Dérive" /> : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2.5">
        <span className="flex-1 min-w-0 text-[13px] font-bold text-slate-500 first-letter:uppercase">
          {dayjs(a.date).format("dddd D MMMM YYYY")} · Course
        </span>
        <button aria-label="Fermer" onClick={onFermer} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200"><X size={15} weight="bold" /></button>
      </div>
      <div>
        <h2 className="text-[22px] font-extrabold leading-tight">{a.name || "Course"}</h2>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold text-slate-500">
          {a.lieu_nom && <span className="flex items-center gap-1"><MapPin size={14} weight="bold" />{a.lieu_nom}</span>}
          {a.heure_depart && <span className="flex items-center gap-1"><Clock size={14} weight="bold" />Départ {String(a.heure_depart).slice(0, 5).replace(":", "h")}</span>}
        </div>
        {statut && <span className="mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-extrabold" style={{ background: statut.fond, color: statut.couleur }}>{statut.nom}</span>}
      </div>

      {!passee && a.type !== "off" && <Link href={`/course?id=${id}`} className="block rounded-2xl bg-slate-900 py-3 text-center text-[15px] font-bold text-white hover:bg-slate-800">Son plan de course</Link>}

      {a.comment && (
        <section className={`rounded-2xl p-4 space-y-1 ${douleur ? "bg-red-50 border border-red-200" : "bg-blue-50"}`}>
          <div className={`text-[11px] font-extrabold tracking-wider flex items-center gap-1 ${douleur ? "text-red-700" : "text-blue-700"}`}>
            {douleur && <Warning size={14} weight="bold" />}{douleur ? "DOULEUR SIGNALÉE" : "SON COMMENTAIRE"}
          </div>
          <p className={`text-[15px] italic ${douleur ? "font-semibold text-red-900" : "text-slate-700"}`}>« {a.comment} »</p>
        </section>
      )}

      {tuiles.length > 0 && <div className="grid grid-cols-3 gap-1.5">{tuiles}</div>}

      {passee && a.temps_vise_h && h > 0 && a.status !== "dnf" && (
        <p className="text-sm font-semibold text-slate-600">Temps visé {chronoCourse(Number(a.temps_vise_h))} · fait <b>{chronoCourse(h)}</b></p>
      )}

      {a.classement && (
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-extrabold tracking-wider text-slate-400 mb-0.5">PLACE</div>
          <div className="text-[19px] font-black text-slate-900">{a.classement}{a.classement === 1 ? "er" : "e"}{a.participants ? ` sur ${a.participants}` : ""}</div>
          {placeMots(a.classement, a.participants ?? null) && <div className="text-sm font-semibold text-slate-600">{placeMots(a.classement, a.participants ?? null)}</div>}
        </section>
      )}

      {a.rpe != null && (
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-extrabold tracking-wider text-slate-400 mb-1.5">RESSENTI</div>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-[9px] rounded-full overflow-hidden" style={{ background: "rgba(148,163,184,0.25)" }}>
              <div className="h-full rounded-full bg-orange-500" style={{ width: `${Math.max(4, Math.min(100, a.rpe * 10))}%` }} />
            </div>
            <span className="text-[15px] font-black text-slate-800">{a.rpe}/10</span>
          </div>
        </section>
      )}

      {(phraseDepart || phraseFin) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-0.5">
          <div className="text-[11px] font-extrabold tracking-wider text-slate-400 mb-0.5">LA COURSE</div>
          {phraseDepart && <p className="text-sm font-bold text-slate-800">{phraseDepart}</p>}
          {phraseFin && <p className={phraseDepart ? "text-sm text-slate-700" : "text-sm font-bold text-slate-800"}>{phraseFin}</p>}
          <p className="text-xs text-slate-400">Allure ramenée à plat, montées et descentes retirées.</p>
        </section>
      )}

      {tiz && (
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-extrabold tracking-wider text-slate-400 mb-2">ZONES DE CŒUR</div>
          {(() => {
            const total = tiz.reduce((x, y) => x + y, 0) || 1;
            const zc = ["#93c5fd", "#22c55e", "#f59e0b", "#f97316", "#ef4444"];
            return tiz.map((sec, i) => {
              const pct = Math.round((sec / total) * 100);
              return (
                <div key={i} className="flex items-center gap-2 mb-1.5">
                  <span className="w-6 text-xs font-extrabold text-slate-500">Z{i + 1}</span>
                  <div className="flex-1 h-3 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(pct, 1)}%`, background: zc[i % zc.length] }} /></div>
                  <span className="w-16 text-right text-xs text-slate-500">{pct} % · {Math.round(sec / 60)}′</span>
                </div>
              );
            });
          })()}
        </section>
      )}

      {passee && !avecSortie && (
        <p className="text-xs font-semibold text-slate-400">Pas de sortie Strava ou montre reliée à cette course : seulement ce qui a été noté.</p>
      )}
      {!passee && a.temps_vise_h && <p className="text-sm font-semibold text-slate-600">Temps visé {chronoCourse(Number(a.temps_vise_h))}</p>}
    </div>
  );
}
