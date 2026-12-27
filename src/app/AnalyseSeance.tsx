"use client";
// ─────────────────────────────────────────────────────────────────────────
// L'analyse d'une séance faite, sur le site (09/12/2026) : pendant web de
// l'écran d'analyse de l'app (App-Coach, app/session/[id].tsx). La carte de
// réponse en haut (chaque bloc jugé), quatre vignettes, un seul graphique où l'on
// choisit la courbe, les zones, les chiffres ; le reste est replié (22/12/2026). Tout vient de sessions + session_streams :
// une sortie du home-trainer (sans Strava ni montre) s'analyse comme les autres.
// ─────────────────────────────────────────────────────────────────────────
import React, { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { CaretDown, CaretUp, ChartLine, Clock, Gauge, Heart, Heartbeat, Lightning, MapTrifold, Path, Smiley, type Icon } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";
import { lectureDeSeance, SELECTABLE_TYPES, type Reading, type SessionType } from "./sessionReading";
import { dureeMots, lireDessin } from "./dessin-seance";
import { miniCourbe, type Mini } from "./mini-courbe";
import { valeurBloc, type EtatBloc } from "./blocs-seance";
import { SPORT_COULEUR } from "./commun";
import Superposition from "./Superposition";
import AlluresTenues from "./AlluresTenues";
import { BilanReserve } from "./ReserveVelo";

export type Courbes = {
  n: number; sport: string; t: number[];
  hr: number[] | null; watts: number[] | null; v: number[] | null;
  cad: number[] | null; alt: number[] | null; d: number[] | null;
  gap: number[] | null; power_curve: Record<string, number> | null;
  avg_cadence: number | null; avg_pace: number | null; source?: string;
  laps?: { t: number; d: number }[] | null;
};

/** Les courbes d'une séance (session_streams) : undefined pendant le chargement, null s'il n'y en a pas. */
export function useCourbes(sessionId: string | null | undefined): Courbes | null | undefined {
  const [c, setC] = useState<{ id: string; c: Courbes | null } | null>(null);
  useEffect(() => {
    if (!sessionId) return;
    let vivant = true;
    supabase.from("session_streams").select("streams").eq("session_id", sessionId).maybeSingle()
      .then(({ data }) => { if (vivant) setC({ id: sessionId, c: (data?.streams as Courbes) ?? null }); });
    return () => { vivant = false; };
  }, [sessionId]);
  return sessionId && c?.id === sessionId ? c.c : undefined;
}

/** VMA et FTP de l'athlète à qui appartient la séance. */
export function useReperes(userId: string | null | undefined): { vma: number | null; ftp: number | null; pret: boolean } {
  const [r, setR] = useState<{ vma: number | null; ftp: number | null; pret: boolean }>({ vma: null, ftp: null, pret: false });
  useEffect(() => {
    if (!userId) return;
    let vivant = true;
    supabase.from("athlete_metrics").select("vma_kmh, ftp_w").eq("user_id", userId).maybeSingle()
      .then(({ data }) => { if (vivant) setR({ vma: data?.vma_kmh ? Number(data.vma_kmh) : null, ftp: Number(data?.ftp_w) > 0 ? Number(data!.ftp_w) : null, pret: true }); });
    return () => { vivant = false; };
  }, [userId]);
  return r;
}

const C = { text: "#1e293b", sub: "#64748b", muted: "#94a3b8", blue: "#2563eb", good: "#16a34a", warn: "#b45309", pace: "#2563eb", gap: "#0891b2", hr: "#ef4444", power: "#7c3aed", cad: "#db2777", alt: "#94a3b8" };
const CARTE = "bg-white rounded-2xl border border-slate-200";

type Kind = "run" | "trail" | "velo" | "swim" | "other";
const kindOf = (s?: string): Kind => (s === "Run" ? "run" : s === "Trail" ? "trail" : s === "Vélo" ? "velo" : s === "Natation" ? "swim" : "other");
const mmss = (sec: number) => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const fmtDur = (sec: number) => {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m}:${String(ss).padStart(2, "0")}`;
};
const virgule = (x: number) => String(x).replace(".", ",");

// vitesse m/s → allure s/km (lissage des arrêts, bornage) — comme l'app.
function paceSeries(v: number[], per = 1000): number[] {
  // Un arrêt ou un feu rouge n'écrase plus la courbe : rien au-delà de 1,8 fois l'allure du milieu.
  const roule = v.filter((x) => x >= 0.5).sort((a, b) => a - b), milieu = roule.length ? per / roule[roule.length >> 1] : per;
  const plafond = Math.min(per === 100 ? 240 : per * 0.9, milieu * 1.8);
  let last = Math.min(plafond, milieu);
  return v.map((ms) => { if (ms >= 0.5) last = Math.min(plafond, Math.max(per * 0.15, per / ms)); return last; });
}

type Split = { label: string; pace: number; hr: number | null; dplus: number | null; partial?: boolean };
function computeSplits(d: number[] | null, t: number[] | null, hr: number[] | null, alt: number[] | null, seg: number): Split[] {
  if (!d || !t || d.length < 2) return [];
  const totalM = d[d.length - 1];
  const rows: Split[] = [];
  const segHr = (a: number, b: number) => { let s = 0, c = 0; for (let j = a; j < b; j++) if (hr && hr[j] > 0) { s += hr[j]; c++; } return c ? Math.round(s / c) : null; };
  const segDplus = (a: number, b: number) => { if (!alt) return null; let dp = 0; for (let j = Math.max(a, 1); j < b; j++) { const dd = alt[j] - alt[j - 1]; if (dd > 0) dp += dd; } return Math.round(dp); };
  let prevT = t[0], prevIdx = 0;
  const full = Math.floor(totalM / seg);
  for (let k = 1; k <= full; k++) {
    const target = k * seg;
    let i = prevIdx; while (i < d.length && d[i] < target) i++;
    let tAt: number;
    if (i >= d.length) tAt = t[t.length - 1];
    else if (i === 0) tAt = t[0];
    else { const d0 = d[i - 1], d1 = d[i], frac = d1 > d0 ? (target - d0) / (d1 - d0) : 0; tAt = t[i - 1] + frac * (t[i] - t[i - 1]); }
    rows.push({ label: seg >= 1000 ? String(k) : String(k * seg), pace: tAt - prevT, hr: segHr(prevIdx, i), dplus: segDplus(prevIdx, i) });
    prevT = tAt; prevIdx = i;
  }
  const rem = (totalM - full * seg) / seg;
  if (rem > 0.1) {
    const i = d.length - 1;
    rows.push({ label: "•", pace: (t[i] - prevT) / rem, hr: segHr(prevIdx, d.length), dplus: segDplus(prevIdx, d.length), partial: true });
  }
  return rows;
}

// La phrase du haut, mêmes mots que l'app. Avec des blocs elle les compte.
function phraseAnalyse(r: Reading, coach: boolean): string {
  if (r.titre) return r.titre;
  if (r.conformity === "trop_dur") return `${r.typeLabel} : plus intense que prévu.`;
  if (r.conformity === "trop_facile") return `${r.typeLabel} : plus facile que prévu.`;
  if (r.conformity === "ok") return `${r.typeLabel} : effort au bon endroit.`;
  if (r.conformity === "constat") return `${r.conformityLabel}.`;
  if (r.coherence === "couteux") return `Séance exigeante : elle ${coach ? "lui" : "t'"}${coach ? " " : ""}a coûté plus que l'effort mesuré.`;
  if (r.coherence === "facile") return `Séance qui ${coach ? "lui " : "t'"}a semblé facile : bon signe.`;
  return "Séance faite.";
}

function Barre({ value, color }: { value: number; color: string }) {
  return (
    <div className="flex-1 h-[9px] rounded-full overflow-hidden" style={{ background: "rgba(148,163,184,0.25)" }}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(4, Math.min(100, value * 10))}%`, background: color }} />
    </div>
  );
}

const ETAT: Record<EtatBloc, { mot: string; couleur: string }> = {
  tenu: { mot: "", couleur: "#15803d" }, dessous: { mot: "en dessous", couleur: "#b45309" },
  dessus: { mot: "au-dessus", couleur: "#1d4ed8" }, pas_fait: { mot: "pas fait", couleur: "#64748b" },
};

/** La réponse en grand, puis chaque bloc avec sa puissance (ou son allure) et son cœur. */
function EnTete({ r, couleur, coach, onPickType }: { r: Reading; couleur: string; coach: boolean; onPickType?: (t: SessionType | null) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const libre = r.type === "libre";
  const b = r.blocs && r.blocs.blocs.length > 1 ? r.blocs : null;
  const n = b?.blocs.length ?? 0;
  return (
    <section className="space-y-3 rounded-[26px] p-4 sm:p-5" style={{ background: `linear-gradient(135deg, ${couleur}2e, ${couleur}12)` }}>
      <h2 className="text-[25px] font-extrabold leading-tight text-slate-900">{phraseAnalyse(r, coach)}</h2>
      {b && (
        <div className={`grid gap-2 ${n === 2 || n === 4 ? "grid-cols-2" : "grid-cols-3"} ${n > 3 ? "md:grid-cols-4" : ""} ${n > 8 ? "lg:grid-cols-6" : ""}`}>
          {b.blocs.map((x, i) => {
            const e = ETAT[x.etat];
            return (
              <div key={i} className="flex min-w-0 flex-col items-center justify-center rounded-2xl bg-white/70 px-1.5 py-2.5 text-center">
                <div className="text-[12.5px] font-bold text-slate-600">{b.mot === "série" ? "Série" : "Bloc"} {i + 1}</div>
                <div className="whitespace-nowrap text-xl font-extrabold" style={{ color: e.couleur }}>{x.fait == null ? "–" : valeurBloc(x.fait, b.unite)}</div>
                {x.fc != null && <div className="flex items-center gap-1 text-sm font-extrabold text-slate-800" title={x.fcMax ? `${x.fcMax} au plus haut` : undefined}><Heart size={13} weight="fill" color="#ef4444" aria-label="Cœur" />{x.fc}</div>}
                {x.etat !== "tenu" && <div className="text-xs font-bold" style={{ color: e.couleur }}>{e.mot}</div>}
              </div>
            );
          })}
        </div>
      )}
      {(r.prevu || !libre || onPickType) && <div className="flex items-center gap-3">
        <span className="flex-1 text-[13.5px] font-semibold text-slate-600">{r.prevu ?? ""}</span>
        {(!libre || onPickType) && <button type="button" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} className="flex items-center gap-1 rounded-full bg-white/70 px-3 py-1.5 text-[13px] font-extrabold text-slate-700 hover:bg-white">
          {libre ? "C'était quoi ?" : r.typeLabel} {ouvert ? <CaretUp size={13} weight="bold" /> : <CaretDown size={13} weight="bold" />}
        </button>}
      </div>}
      {ouvert && (
        <div className="space-y-2">
          {r.conformityWhy && r.conformity !== "constat" && <p className="text-[13.5px] font-semibold text-slate-600">{r.conformityWhy}</p>}
          {onPickType && <>
            <div className="text-[13px] font-extrabold text-slate-700">{libre ? "Choisis, l'analyse s'adapte." : r.typeSource === "athlete" ? "Corrigé par toi. Reclique dessus pour revenir au choix de l'app." : "Pas le bon type ? Corrige-le."}</div>
            <div className="flex flex-wrap gap-1.5">
              {SELECTABLE_TYPES.map((t) => {
                const on = t.type === r.type;
                return <button key={t.type} type="button" onClick={() => { onPickType(r.typeSource === "athlete" && on ? null : t.type); setOuvert(false); }}
                  className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${on ? "bg-slate-900 text-white" : "bg-white/80 text-slate-600 hover:bg-white"}`}>{t.label}</button>;
              })}
            </div>
          </>}
        </div>
      )}
    </section>
  );
}

/** Le petit dessin au bas d'une vignette : ce qu'elle dit, sans un mot de plus. */
function MiniDessin({ m, couleur }: { m: Mini; couleur: string }) {
  if (m.crans != null) return (
    <div className="flex h-7 items-end gap-[3px]" aria-hidden>{Array.from({ length: 10 }, (_, i) => (() => {
      const plein = i < Math.round(m.crans!), mesure = m.mesure != null && i === Math.round(m.mesure) - 1;
      // Le cran du coût réel en violet ; à égalité avec le ressenti, moitié violet moitié orange.
      const fond = mesure && plein && i === Math.round(m.crans!) - 1 ? `linear-gradient(${MESURE} 50%, ${couleur} 50%)` : mesure ? MESURE : couleur;
      return <div key={i} className="flex-1 rounded-[3px]" style={{ height: `${35 + i * 7}%`, background: fond, opacity: mesure || plein ? 0.9 : 0.18 }} />;
    })())}</div>
  );
  if (m.part != null) return (
    <div className="flex h-7 items-center" aria-hidden><div className="h-2.5 w-full overflow-hidden rounded-full" style={{ background: `${couleur}2e` }}><div className="h-full rounded-full" style={{ width: `${Math.min(1, m.part) * 100}%`, background: couleur }} /></div></div>
  );
  if (m.barres) { const max = Math.max(1, ...m.barres); return (
    <div className="flex h-7 items-end gap-[2px]" aria-hidden>{m.barres.map((x, i) => <div key={i} className="flex-1 rounded-[2px]" style={{ height: `${Math.max(12, (x / max) * 100)}%`, background: couleur, opacity: 0.75 }} />)}</div>
  ); }
  const c = miniCourbe(m.serie, 100, 28);
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="block h-7 w-full" aria-hidden>
      {c && <><path d={c.surface} fill={couleur} opacity={0.16} /><path d={c.trait} fill="none" stroke={couleur} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></>}
    </svg>
  );
}

const MESURE = "#6366f1";
export type Carre = { I: Icon; couleur: string; titre: string; valeur: string; mini: Mini };
export const Vignettes4 = ({ v }: { v: Carre[] }) => (
  <div className={`grid grid-cols-2 gap-2 ${v.length === 3 ? "lg:grid-cols-3" : v.length === 2 ? "" : "lg:grid-cols-4"}`}>
    {v.map(({ I, couleur, titre, valeur, mini }, i) => (
      <div key={titre} className={`${i === v.length - 1 && i % 2 === 0 ? "max-lg:col-span-2" : ""} min-w-0 rounded-[18px] px-3.5 py-3 text-center`} style={{ background: `${couleur}1a` }}>
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: couleur }}><I size={16} weight="bold" color="#fff" /></span>
          <span className="truncate text-[13px] font-bold text-slate-600">{titre}</span>
        </div>
        <div className="mb-1.5 mt-1 truncate text-[24px] font-extrabold text-slate-900">{valeur}</div>
        <MiniDessin m={mini} couleur={couleur} />
        {mini.mesure != null && <div className="mt-1.5 text-[12.5px] font-extrabold" style={{ color: MESURE }}>coût réel {mini.mesure}</div>}
      </div>
    ))}
  </div>
);

/** Un seul graphique : on choisit la courbe. */
function ChoixCourbe({ courbes }: { courbes: { nom: string; vue: React.ReactNode }[] }) {
  const [nom, setNom] = useState<string | null>(null);
  const c = courbes.find((x) => x.nom === nom) ?? courbes[0];
  return (
    <div className="space-y-3">
      {courbes.length > 1 && (
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
          {courbes.map((x) => <button key={x.nom} type="button" aria-pressed={x === c} onClick={() => setNom(x.nom)}
            className={`shrink-0 rounded-xl px-3 py-2 text-[13px] font-extrabold ${x === c ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{x.nom}</button>)}
        </div>
      )}
      <div key={c.nom}>{c.vue}</div>
    </div>
  );
}

const ZONE = ["#93c5fd", "#22c55e", "#f59e0b", "#f97316", "#ef4444"], NOM_ZONE = ["Très facile", "Facile", "Moyen", "Dur", "À fond"];
function ZonesCoeur({ zones, coach }: { zones: number[]; coach: boolean }) {
  return (
    <section className={`${CARTE} space-y-3 p-4`}>
      <h3 className="text-base font-extrabold text-slate-800">{coach ? "Son" : "Ton"} cœur, zone par zone</h3>
      <div className="flex h-5 gap-0.5 overflow-hidden rounded-lg">{zones.map((s, i) => (s > 0 ? <div key={i} style={{ flex: s, background: ZONE[i % 5] }} /> : null))}</div>
      <div className="flex gap-1">
        {zones.map((s, i) => (
          <div key={i} className="min-w-0 flex-1 text-center">
            <div className={`text-base font-extrabold ${s >= 30 ? "text-slate-900" : "text-slate-400"}`}>{Math.round(s / 60)} min</div>
            <div className="text-[11.5px] font-bold leading-tight text-slate-600"><span style={{ color: ZONE[i % 5] }}>●</span> {zones.length === 5 ? NOM_ZONE[i] : `Zone ${i + 1}`}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

const Chiffres = ({ liste, titre }: { liste: [string, string][]; titre: string }) => (
  <section className={`${CARTE} space-y-3 p-4`}>
    <h3 className="text-base font-extrabold text-slate-800">{titre}</h3>
    <div className="grid grid-cols-3 gap-2 md:grid-cols-4 lg:grid-cols-5">
      {liste.map(([v, l]) => (
        <div key={l} className="min-w-0 rounded-[14px] bg-slate-100/80 px-1 py-2.5 text-center">
          <div className="whitespace-nowrap text-[17px] font-extrabold text-slate-900">{v}</div>
          <div className="truncate text-xs font-semibold text-slate-500">{l}</div>
        </div>
      ))}
    </div>
  </section>
);

/** Une carte fermée : le titre et l'essentiel ; le détail au clic. */
export function Repli({ I, titre, valeur, children }: { I: Icon; titre: string; valeur?: string; children: React.ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <section className={`${CARTE} px-4`}>
      <button type="button" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} className="flex min-h-[54px] w-full items-center gap-2.5 text-left">
        <I size={20} weight="bold" className="shrink-0 text-slate-500" />
        <span className="flex-1 text-[15px] font-extrabold text-slate-800">{titre}</span>
        {valeur && <span className="text-[13px] font-semibold text-slate-500">{valeur}</span>}
        {ouvert ? <CaretUp size={16} weight="bold" className="text-slate-400" /> : <CaretDown size={16} weight="bold" className="text-slate-400" />}
      </button>
      {ouvert && <div className="pb-4">{children}</div>}
    </section>
  );
}

function Graphe({ titre, unite, note, t, valeurs, couleur, format, moyenne, sansMoyenne }: {
  titre: string; unite?: string; note?: string; t: number[]; valeurs: number[]; couleur: string;
  format?: (v: number) => string; moyenne?: number | null; sansMoyenne?: boolean;
}) {
  const data = useMemo(() => valeurs.map((v, i) => ({ x: ((t[i] ?? i) - (t[0] ?? 0)) / 60, v })).filter((p) => Number.isFinite(p.v)), [t, valeurs]);
  if (data.length < 3) return null;
  const vs = data.map((p) => p.v);
  const min = Math.min(...vs), max = Math.max(...vs), pad = Math.max(1, (max - min) * 0.1);
  const bas = Math.floor(min - pad), haut = Math.ceil(max + pad);
  const moy = moyenne ?? vs.reduce((a, b) => a + b, 0) / vs.length;
  const id = `g-${titre.replace(/\W/g, "")}`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <h3 className="text-sm font-bold text-slate-500">{titre}{unite ? ` · ${unite}` : ""}</h3>
        {note && <span className="text-xs font-bold text-slate-500">{note}</span>}
      </div>
      <ResponsiveContainer width="100%" height={160}>
        <AreaChart data={data} margin={{ top: 4, right: 6, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={couleur} stopOpacity={0.2} /><stop offset="100%" stopColor={couleur} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis dataKey="x" type="number" domain={[0, "dataMax"]} tickFormatter={(m: number) => `${Math.round(m)}′`} tick={{ fontSize: 10.5, fill: C.muted }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} />
          <YAxis domain={[bas, haut]} tickFormatter={format ?? ((v: number) => String(Math.round(v)))} tick={{ fontSize: 10.5, fill: C.muted }} width={format ? 40 : 34} axisLine={false} tickLine={false} tickCount={4} />
          <Area dataKey="v" type="monotone" stroke={couleur} strokeWidth={2} fill={`url(#${id})`} isAnimationActive={false} dot={false} />
          {!sansMoyenne && moy >= bas && moy <= haut && <ReferenceLine y={moy} stroke={C.muted} strokeDasharray="4 4" />}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// Courbe de puissance (vélo) : W max par durée.
function CourbePuissance({ curve }: { curve: Record<string, number> }) {
  const lab: Record<number, string> = { 30: "30s", 60: "1′", 300: "5′", 900: "15′", 1800: "30′", 2700: "45′", 3600: "1h" };
  const data = [30, 60, 300, 900, 1800, 2700, 3600].filter((w) => curve[String(w)] != null).map((w) => ({ x: lab[w], v: curve[String(w)] }));
  if (data.length < 2) return null;
  return (
    <div>
      <ResponsiveContainer width="100%" height={150}>
        <LineChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: 0 }}>
          <XAxis dataKey="x" tick={{ fontSize: 10.5, fill: C.muted }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} />
          <YAxis tick={{ fontSize: 10.5, fill: C.muted }} width={34} axisLine={false} tickLine={false} tickCount={4} domain={["dataMin - 20", "dataMax + 20"]} tickFormatter={(v: number) => String(Math.round(v))} />
          <Line dataKey="v" stroke={C.power} strokeWidth={2.5} dot={{ r: 3, fill: C.power }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Seance = Record<string, any>;

export function useLecture(sess: Seance | null, s: Courbes | null | undefined, vma: number | null, ftp: number | null) {
  const durSec = s?.t?.length ? s.t[s.t.length - 1] : (sess?.planned_hour ? sess.planned_hour * 3600 : null);
  // Même fonction que le verdict du panneau coach : ils ne se contredisent jamais.
  const reading = useMemo(() => (sess ? lectureDeSeance(sess, s, vma, ftp) : null), [sess, s, vma, ftp]);
  return { reading, durSec };
}

/** La partie haute : la réponse, les vignettes, le graphique, les zones et les chiffres. */
export function AnalyseHaut({ sess, s, coach, onType }: { sess: Seance; s: Courbes | null | undefined; coach: boolean; onType?: (t: SessionType | null) => void }) {
  const { vma, ftp, pret } = useReperes(sess.user_id);
  const { reading, durSec } = useLecture(sess, s, vma, ftp);
  const kind = kindOf(sess.sport);
  const swim = kind === "swim", velo = kind === "velo", trail = kind === "trail", run = kind === "run" || trail;
  const force = sess.sport === "Muscu" || sess.sport === "Renfo" || sess.sport === "Mobilité";
  const hrMax = s?.hr?.length ? Math.max(...s.hr) || null : null;
  const cadMult = run && s?.avg_cadence != null && s.avg_cadence < 120 ? 2 : 1;
  const cadence = s?.avg_cadence ? Math.round(s.avg_cadence * cadMult) : null;
  const avgSpeedKmh = (() => {
    if (s?.v?.length) { const m = s.v.filter((x) => x > 0.8); if (m.length) return Math.round((m.reduce((a, b) => a + b, 0) / m.length) * 36) / 10; }
    return sess.strava_distance != null && durSec ? Math.round((sess.strava_distance / (durSec / 3600)) * 10) / 10 : null;
  })();
  const kJ = sess.strava_avg_watts != null && durSec ? Math.round((sess.strava_avg_watts * durSec) / 1000) : null;
  const maxW = s?.watts?.length ? Math.max(...s.watts) : null, maxKmh = s?.v?.length ? Math.round(Math.max(...s.v) * 36) / 10 : null;
  // Altitude plate (salle, home-trainer, piste) : une courbe sans relief ne dit rien (comme l'app).
  const altUtile = !!s?.alt?.length && Math.max(...s.alt) - Math.min(...s.alt) >= 5;
  const maxAlt = s?.alt?.length ? Math.round(Math.max(...s.alt)) : null;
  const gapMoy = s?.gap ? (() => { const p = s.gap.filter((x) => x > 0.5); return p.length ? Math.round(1000 / (p.reduce((a, b) => a + b, 0) / p.length)) : null; })() : null;
  const aW = !!s?.watts?.some((w) => w > 0), aV = !!s?.v?.some((x) => x > 0), aCad = !!s?.cad?.some((x) => x > 0), aFc = !!s?.hr?.some((x) => x > 0);
  // Enregistrée par l'app (salle, chrono) : sa propre page porte déjà ces vignettes.
  const autre = sess.sport === "Autre";   // ski, marche, yoga : les types de course n'ont pas de sens
  const appSeule = sess.sport !== "Mobilité" && (!!sess.salle || !!sess.chrono?.etapes?.length);
  const coeurApp = Array.isArray((sess.salle ?? sess.chrono)?.fc);   // sa page a déjà la courbe du cœur
  const dessin = !force && lireDessin(sess.workout_text, ftp).length >= 2;
  // Le temps de lire la FTP et les courbes : rien, plutôt qu'un verdict qui change sous les yeux.
  if (appSeule && coeurApp) return null;
  if (!pret || s === undefined) return <div className={`${CARTE} h-40 animate-pulse`} />;
  const min = (sec: number) => dureeMots(Math.round(sec / 60) * 60);
  const prevuS = (Number(sess.prescribed_hour) || 0) * 3600;
  const quatre = [
    durSec != null ? { I: Clock, couleur: "#2563eb", titre: "Durée", valeur: min(durSec), mini: { part: prevuS > 0 ? durSec / prevuS : 1 } } : null,
    sess.rpe != null ? { I: Smiley, couleur: "#f59e0b", titre: "Ressenti", valeur: `${sess.rpe}/10`, mini: { crans: Number(sess.rpe), mesure: force ? null : reading?.cost } } : null,
    sess.strava_avg_hr != null ? { I: Heartbeat, couleur: "#ef4444", titre: "Cœur", valeur: `${Math.round(sess.strava_avg_hr)}`, mini: { serie: s?.hr } } : null,
    velo && sess.strava_avg_watts != null ? { I: Lightning, couleur: "#7c3aed", titre: "Puissance", valeur: `${Math.round(sess.strava_avg_watts)} W`, mini: { serie: s?.watts } }
      : run && s?.avg_pace != null ? { I: Gauge, couleur: SPORT_COULEUR[sess.sport] ?? C.blue, titre: "Allure", valeur: `${mmss(s.avg_pace)}/km`, mini: { serie: s?.v } }
      : swim && sess.strava_pace_100 != null ? { I: Gauge, couleur: "#0891b2", titre: "Allure", valeur: `${mmss(sess.strava_pace_100)}/100 m`, mini: { serie: s?.v } }
      : Number(sess.strava_distance) > 0 ? { I: Path, couleur: "#16a34a", titre: "Distance", valeur: `${virgule(sess.strava_distance)} km`, mini: { serie: s?.v } } : null,
  ].filter((x): x is NonNullable<typeof x> => !!x);
  const chiffres = [
    hrMax != null ? [`${hrMax}`, "cœur max"] : null,
    Number(sess.strava_distance) > 0 ? [`${virgule(sess.strava_distance)} km`, "distance"] : null,
    velo && avgSpeedKmh ? [`${virgule(avgSpeedKmh)} km/h`, "vitesse"] : null,
    !swim && Number(sess.strava_elevation) > 0 ? [`${Math.round(sess.strava_elevation)} m`, "montée"] : null,
    trail && gapMoy != null ? [`${mmss(gapMoy)}/km`, "allure à plat"] : null,
    cadence ? [`${cadence}`, swim ? "coups/min" : "cadence"] : null,
    swim && sess.strava_swolf != null ? [`${Math.round(sess.strava_swolf)}`, "SWOLF"] : null,
    sess.strava_tss != null ? [`${Math.round(sess.strava_tss)}`, "charge"] : null,
    velo && kJ ? [`${kJ} kJ`, "travail"] : null,
    velo && maxW ? [`${maxW} W`, "puissance max"] : null,
    velo && maxKmh ? [`${virgule(maxKmh)} km/h`, "vitesse max"] : null,
    sess.strava_hr_drift != null && reading?.driftWord ? [`${sess.strava_hr_drift > 0 ? "+" : ""}${virgule(sess.strava_hr_drift)} %`, `dérive : ${reading.driftWord}`] : null,
  ].filter(Boolean) as [string, string][];
  const t = s?.t ?? [];
  const courbes = !s ? [] : ([
    !force && (dessin || (velo && aW)) ? { nom: dessin && !velo ? "Le plan" : "Puissance", vue: <><Superposition workoutText={sess.workout_text} ftp={velo ? ftp : null} t={s.t} watts={s.watts} hr={s.hr} soi={!coach} />{run && !reading?.blocs ? <AlluresTenues workoutText={sess.workout_text} tours={s.laps} t={s.t} v={s.v} /> : null}</> } : null,
    run && aV ? { nom: "Allure", vue: <Graphe titre="Allure" unite="min/km" note={s.avg_pace != null ? `Moy ${mmss(s.avg_pace)}` : undefined} t={t} valeurs={paceSeries(s.v!)} couleur={C.pace} format={mmss} moyenne={s.avg_pace} /> } : null,
    trail && s.gap ? { nom: "Allure à plat", vue: <Graphe titre="Montées et descentes retirées" unite="min/km" note={gapMoy != null ? `Moy ${mmss(gapMoy)}` : undefined} t={t} valeurs={paceSeries(s.gap)} couleur={C.gap} format={mmss} moyenne={gapMoy} /> } : null,
    swim && aV ? { nom: "Allure", vue: <Graphe titre="Allure" unite="/100m" note={sess.strava_pace_100 != null ? `Moy ${mmss(sess.strava_pace_100)}` : undefined} t={t} valeurs={paceSeries(s.v!, 100)} couleur={C.pace} format={mmss} moyenne={sess.strava_pace_100} /> } : null,
    aFc ? { nom: "Cœur", vue: <Graphe titre="Cœur" unite="battements/min" note={`Moy ${sess.strava_avg_hr != null ? Math.round(sess.strava_avg_hr) : "–"} · Max ${hrMax ?? "–"}`} t={t} valeurs={s.hr!} couleur={C.hr} moyenne={sess.strava_avg_hr} /> } : null,
    aCad ? { nom: "Cadence", vue: <Graphe titre="Cadence" unite={swim ? "coups/min" : run ? "pas/min" : "tours/min"} note={cadence != null ? `Moy ${cadence}` : undefined} t={t} valeurs={s.cad!.map((c) => c * cadMult)} couleur={C.cad} moyenne={cadence} /> } : null,
    velo && aV ? { nom: "Vitesse", vue: <Graphe titre="Vitesse" unite="km/h" note={`Moy ${avgSpeedKmh != null ? virgule(avgSpeedKmh) : "–"} · Max ${maxKmh != null ? virgule(maxKmh) : "–"}`} t={t} valeurs={s.v!.map((ms) => Math.round(ms * 36) / 10)} couleur={C.pace} moyenne={avgSpeedKmh} /> } : null,
    !swim && altUtile ? { nom: "Altitude", vue: <Graphe titre="Altitude" unite="m" note={`${sess.strava_elevation != null ? `D+ ${Math.round(sess.strava_elevation)} · ` : ""}Max ${maxAlt ?? "–"}`} t={t} valeurs={s.alt!} couleur={C.alt} sansMoyenne /> } : null,
    !force && !dessin && !velo && aW ? { nom: dessin && !velo ? "Le plan" : "Puissance", vue: <><Superposition workoutText={sess.workout_text} ftp={velo ? ftp : null} t={s.t} watts={s.watts} hr={s.hr} soi={!coach} />{run && !reading?.blocs ? <AlluresTenues workoutText={sess.workout_text} tours={s.laps} t={s.t} v={s.v} /> : null}</> } : null,
  ].filter(Boolean) as { nom: string; vue: React.ReactNode }[]);
  const zones = Array.isArray(sess.strava_time_in_zone) && (sess.strava_time_in_zone as number[]).some((z) => z > 0) ? (sess.strava_time_in_zone as number[]) : null;
  return (
    <div className="space-y-4">
      {force ? (!appSeule && quatre.length > 0 && <Vignettes4 v={quatre} />)
        : reading && <><EnTete r={autre ? { ...reading, type: "libre", titre: "Séance faite" } : reading} couleur={SPORT_COULEUR[sess.sport] ?? "#2563eb"} coach={coach} onPickType={coach || autre ? undefined : onType} /><Vignettes4 v={quatre} /></>}
      {courbes.length > 0 && (
        <section className={`${CARTE} space-y-3 p-4`}>
          <h3 className="text-base font-extrabold text-slate-800">{dessin ? "Prévu et fait" : force ? "Le cœur" : coach ? "Sa sortie" : "Ta sortie"}</h3>
          <ChoixCourbe courbes={courbes} />
        </section>
      )}
      {velo && s?.t && s.watts?.some((w) => w > 0) && <BilanReserve sessionId={sess.id} userId={sess.user_id} ftp={ftp} t={s.t} watts={s.watts} coach={coach} />}
      {zones && <ZonesCoeur zones={zones} coach={coach} />}
      {!force && chiffres.length > 0 && <Chiffres liste={chiffres} titre="Tous les chiffres" />}
    </div>
  );
}

/** La partie basse, repliée : meilleures puissances, kilomètre par kilomètre. */
export function AnalyseCourbes({ sess, s }: { sess: Seance; s: Courbes | null | undefined }) {
  const kind = kindOf(sess.sport);
  const swim = kind === "swim", velo = kind === "velo";
  const seg = swim ? 100 : 1000;
  const splits = useMemo(() => (s ? computeSplits(s.d, s.t, s.hr, s.alt, seg) : []), [s, seg]);
  const maxSpeed = splits.length ? Math.max(...splits.map((r) => seg / r.pace)) : 1;
  // Une longue sortie fait vite 30 lignes : les 10 premières, le reste sur demande.
  const [tousKm, setTousKm] = useState(false);
  if (!s) return null;
  const c5 = s.power_curve?.["300"];
  return (
    <div className="space-y-4">
      {velo && s.power_curve && Object.keys(s.power_curve).length >= 2 && (
        <Repli I={ChartLine} titre="Meilleures puissances" valeur={c5 ? `${Math.round(c5)} W sur 5 min` : ""}><CourbePuissance curve={s.power_curve} /></Repli>
      )}
      {splits.length > 0 && (
        <Repli I={MapTrifold} titre={swim ? "Longueur par longueur" : "Kilomètre par kilomètre"} valeur={swim ? "tous les 100 m" : `${splits.filter((x) => !x.partial).length} km`}>
            <table className="w-full text-[13px]">
              <thead><tr className="text-xs text-slate-400 text-left">
                <th className="w-10 font-normal">{swim ? "M" : "KM"}</th><th className="w-16 font-normal">{velo ? "KM/H" : "ALLURE"}</th><th />
                {!swim && s.alt && <th className="w-10 text-right font-normal">D+</th>}{s.hr && <th className="w-10 text-right font-normal">FC</th>}
              </tr></thead>
              <tbody>
                {(tousKm ? splits : splits.slice(0, 10)).map((r, i) => (
                  <tr key={i} className={i ? "border-t border-slate-100" : ""}>
                    <td className="py-1">{r.label}</td>
                    <td className="font-bold">{velo ? virgule(Math.round((seg / r.pace) * 3.6 * 10) / 10) : mmss(r.pace)}</td>
                    <td className="pr-2"><div className="h-2 rounded" style={{ width: `${Math.max(8, ((seg / r.pace) / maxSpeed) * 100)}%`, background: r.partial ? C.muted : C.pace }} /></td>
                    {!swim && s.alt && <td className="text-right text-slate-500">{r.dplus ?? "–"}</td>}
                    {s.hr && <td className="text-right text-slate-500">{r.hr ?? "–"}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {splits.length > 10 && (
              <button type="button" onClick={() => setTousKm((x) => !x)} className="mt-2 w-full text-center text-[13px] font-bold text-blue-600 hover:underline">
                {tousKm ? "Replier" : `Voir les ${splits.length} ${swim ? "longueurs de 100 m" : "km"}`}
              </button>
            )}
        </Repli>
      )}
    </div>
  );
}
