"use client";
// ─────────────────────────────────────────────────────────────────────────
// L'analyse d'une séance faite, sur le site (09/12/2026) : pendant web de
// l'écran d'analyse de l'app (App-Coach, app/session/[id].tsx). La carte de
// lecture (verdict, type, ressenti et coût réel), les chiffres en tuiles,
// « Prévu et fait » (le dessin de la séance et la vraie puissance
// par-dessus), puis les courbes. Tout vient de sessions + session_streams :
// une sortie du home-trainer (sans Strava ni montre) s'analyse comme les autres.
// ─────────────────────────────────────────────────────────────────────────
import React, { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { CaretDown, CaretUp } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";
import { lectureDeSeance, SELECTABLE_TYPES, type Reading, type SessionType } from "./sessionReading";
import { lireDessin } from "./dessin-seance";
import Superposition from "./Superposition";
import AlluresTenues from "./AlluresTenues";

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
  let last = per * 0.36;
  return v.map((ms) => { if (ms >= 0.5) last = Math.min(per * 0.9, Math.max(per * 0.15, per / ms)); return last; });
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

// Phrase-verdict en langage clair — mêmes mots que l'app.
function headline(r: Reading): string {
  const t = r.typeLabel;
  if (r.conformity === "trop_dur") return `${t} : plus intense que prévu.`;
  if (r.conformity === "trop_facile") return `${t} : plus facile que prévu. Tu pouvais pousser un peu plus.`;
  if (r.conformity === "ok") return `${t} : effort au bon endroit.`;
  if (r.conformity === "constat") return `${r.conformityLabel} — pas de plan à respecter ici, juste ce que ton cœur a encaissé.`;
  if (r.coherence === "couteux") return `Séance exigeante : elle t'a coûté plus que la charge mesurée.`;
  if (r.coherence === "facile") return `Séance qui t'a semblé facile pour la charge — bon signe de forme.`;
  return "Séance faite.";
}

function Barre({ value, color }: { value: number; color: string }) {
  return (
    <div className="flex-1 h-[9px] rounded-full overflow-hidden" style={{ background: "rgba(148,163,184,0.25)" }}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(4, Math.min(100, value * 10))}%`, background: color }} />
    </div>
  );
}

// Muscu et renfo (09/12/2026, comme l'app) : ni type d'endurance à choisir, ni « coût
// réel » au cœur (il sous-estime l'effort en salle) : la carte ne garde que le ressenti.
function LectureCard({ r, onPickType, force, coach }: { r: Reading; onPickType?: (t: SessionType | null) => void; force: boolean; coach: boolean }) {
  const conf = r.conformity === "ok" ? { bg: "#f0fdf4", fg: C.good, bd: "#bbf7d0", ico: "✓" }
    : r.conformity === "constat" ? { bg: "#eff6ff", fg: C.blue, bd: "#c7d7fb", ico: "•" }
    : { bg: "#fffbeb", fg: C.warn, bd: "#fde68a", ico: "!" };
  const cohIco = r.coherence === "couteux" ? "!" : "✓";
  const cohCol = r.coherence === "couteux" ? C.warn : C.good;
  const showGauge = r.rpe != null && (force || r.cost != null);
  const canPick = !!onPickType && !force;
  const [pickerOpen, setPickerOpen] = useState(r.type === "libre" && canPick);
  const showPicker = canPick && pickerOpen;
  return (
    <div className="space-y-3">
      {!force && <h2 className="text-[26px] leading-tight font-extrabold text-slate-900">{headline(r)}</h2>}
      {!force && (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!canPick} onClick={() => setPickerOpen((o) => !o)}
            className="flex items-center gap-1 rounded-full border px-3 py-1.5 text-[13px] font-extrabold disabled:cursor-default" style={{ background: "#eff6ff", borderColor: "#c7d7fb", color: C.blue }}>
            {r.typeLabel}{canPick ? " · changer" : ""}{canPick && (pickerOpen ? <CaretUp size={13} weight="bold" /> : <CaretDown size={13} weight="bold" />)}
          </button>
          {r.conformity !== "na" && (
            <span className="rounded-full border px-3 py-1.5 text-[13px] font-extrabold" style={{ background: conf.bg, borderColor: conf.bd, color: conf.fg }}>{conf.ico} {r.conformityLabel}</span>
          )}
        </div>
      )}
      {!force && r.conformityWhy && (
        <p className="text-[14.5px] font-semibold text-slate-700 leading-snug">
          {r.conformityWhy}
          {r.conformitySource && <span className="text-slate-400">{`  ·  jugé ${({ puissance: "à la puissance", cardio: "au cardio", allure: "à l'allure" } as Record<string, string>)[r.conformitySource] ?? ""}`}</span>}
        </p>
      )}
      {showPicker && (
        <div>
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-400 mb-2">
            {r.type === "libre" ? "C'était quoi ?" : r.typeSource === "athlete" ? "Type corrigé — reclique pour revenir à l'auto" : "Pas le bon type ? Corrige-le"}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SELECTABLE_TYPES.map((st) => {
              const on = st.type === r.type;
              return (
                <button key={st.type} type="button" onClick={() => { onPickType!(r.typeSource === "athlete" && on ? null : st.type); setPickerOpen(false); }}
                  className={`rounded-full border px-2.5 py-1.5 text-[12.5px] font-bold ${on ? "border-blue-600 bg-blue-50 text-blue-600" : "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100"}`}>{st.label}</button>
              );
            })}
          </div>
        </div>
      )}
      {showGauge && (
        <section className={`${CARTE} p-4 space-y-2.5`}>
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            {force ? (coach ? "Son ressenti" : "Ton ressenti") : coach ? "Son ressenti et ce que ça a coûté" : "Ton ressenti et ce que ça a coûté"}
          </div>
          <div className="flex items-center gap-3">
            <span className="w-[72px] text-[13.5px] font-bold text-slate-800">Ressenti</span>
            <Barre value={r.rpe!} color="#f97316" />
            <span className="w-8 text-right text-[15px] font-black text-slate-800">{r.rpe}</span>
          </div>
          {!force && <>
            <div className="flex items-center gap-3">
              <span className="w-[72px] text-[13.5px] font-bold text-slate-800">Coût réel</span>
              <Barre value={r.cost!} color={C.blue} />
              <span className="w-8 text-right text-[15px] font-black text-slate-800">{virgule(r.cost!)}</span>
            </div>
            <div className="flex gap-1.5 text-[13.5px] font-semibold text-slate-500">
              <span className="font-extrabold" style={{ color: cohCol }}>{cohIco}</span>
              <span className="flex-1">{r.coherenceText}</span>
            </div>
          </>}
        </section>
      )}
    </div>
  );
}

// Une tuile de chiffre : libellé en capitales, grand chiffre, unité en petit.
function Tuile({ value, unit, label, tag, large }: { value: string; unit?: string; label: string; tag?: string | null; large?: boolean }) {
  return (
    <div className={`${CARTE} px-2.5 py-3 text-center flex flex-col items-center justify-center min-w-0 ${large ? "col-span-2" : ""}`}>
      <div className={`text-[11px] font-extrabold uppercase tracking-wider truncate max-w-full ${large ? "text-blue-600" : "text-slate-400"}`}>{label}</div>
      <div className={`font-black text-slate-900 whitespace-nowrap ${large ? "text-[32px] tracking-tight" : "text-[21px]"}`}>
        {value}{unit && <span className={`font-bold text-slate-500 ${large ? "text-base" : "text-xs"}`}>{unit}</span>}
      </div>
      {tag && <div className="text-xs font-extrabold text-green-600">{tag}</div>}
    </div>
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
    <section className={`${CARTE} p-4`}>
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <h3 className="text-[15px] font-extrabold text-slate-800">{titre}{unite ? ` · ${unite}` : ""}</h3>
        {note && <span className="text-xs font-bold text-slate-500">{note}</span>}
      </div>
      <ResponsiveContainer width="100%" height={150}>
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
    </section>
  );
}

// Courbe de puissance (vélo) : W max par durée.
function CourbePuissance({ curve }: { curve: Record<string, number> }) {
  const lab: Record<number, string> = { 30: "30s", 60: "1′", 300: "5′", 900: "15′", 1800: "30′", 2700: "45′", 3600: "1h" };
  const data = [30, 60, 300, 900, 1800, 2700, 3600].filter((w) => curve[String(w)] != null).map((w) => ({ x: lab[w], v: curve[String(w)] }));
  if (data.length < 2) return null;
  return (
    <section className={`${CARTE} p-4`}>
      <h3 className="text-[15px] font-extrabold text-slate-800 mb-2">Courbe de puissance · W</h3>
      <ResponsiveContainer width="100%" height={150}>
        <LineChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: 0 }}>
          <XAxis dataKey="x" tick={{ fontSize: 10.5, fill: C.muted }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} />
          <YAxis tick={{ fontSize: 10.5, fill: C.muted }} width={34} axisLine={false} tickLine={false} tickCount={4} domain={["dataMin - 20", "dataMax + 20"]} tickFormatter={(v: number) => String(Math.round(v))} />
          <Line dataKey="v" stroke={C.power} strokeWidth={2.5} dot={{ r: 3, fill: C.power }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </section>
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

/** La partie haute : carte de lecture, tuiles, « Prévu et fait ». */
export function AnalyseHaut({ sess, s, coach, onType }: { sess: Seance; s: Courbes | null | undefined; coach: boolean; onType?: (t: SessionType | null) => void }) {
  const { vma, ftp } = useReperes(sess.user_id);
  const { reading, durSec } = useLecture(sess, s, vma, ftp);
  const kind = kindOf(sess.sport);
  const swim = kind === "swim", velo = kind === "velo", run = kind === "run" || kind === "trail";
  const salle = sess.sport === "Muscu" || sess.sport === "Renfo" || sess.sport === "Mobilité";
  const hrMax = s?.hr?.length ? Math.max(...s.hr) : null;
  const cadMult = run && s?.avg_cadence != null && s.avg_cadence < 120 ? 2 : 1;
  const cadence = s?.avg_cadence != null ? Math.round(s.avg_cadence * cadMult) : null;
  const avgSpeedKmh = (() => {
    if (s?.v?.length) { const m = s.v.filter((x) => x > 0.8); if (m.length) return Math.round((m.reduce((a, b) => a + b, 0) / m.length) * 36) / 10; }
    return sess.strava_distance != null && durSec ? Math.round((sess.strava_distance / (durSec / 3600)) * 10) / 10 : null;
  })();
  const kJ = sess.strava_avg_watts != null && durSec ? Math.round((sess.strava_avg_watts * durSec) / 1000) : null;
  const aDessin = lireDessin(sess.workout_text, ftp).length >= 2;
  const aPuissance = !!s?.watts?.some((w) => w > 0);
  const tuiles = [
    run && s?.avg_pace != null ? <Tuile key="al" large value={mmss(s.avg_pace)} unit="/km" label="Allure" tag={reading?.effortWord} /> : null,
    swim && sess.strava_pace_100 != null ? <Tuile key="a100" large value={mmss(sess.strava_pace_100)} unit="/100m" label="Allure" tag={reading?.effortWord} /> : null,
    velo && sess.strava_avg_watts != null ? <Tuile key="w" large value={`${Math.round(sess.strava_avg_watts)}`} unit=" W" label="Puissance moy." /> : null,
    sess.strava_distance != null && Number(sess.strava_distance) > 0 ? <Tuile key="d" value={virgule(sess.strava_distance)} unit=" km" label="Distance" /> : null,
    durSec != null && (s || sess.strava_activity_id) ? <Tuile key="t" value={fmtDur(durSec)} label="Durée" /> : null,
    velo && avgSpeedKmh != null && avgSpeedKmh > 0 ? <Tuile key="v" value={virgule(avgSpeedKmh)} unit=" km/h" label="Vitesse" /> : null,
    velo && kJ != null ? <Tuile key="kj" value={`${kJ}`} unit=" kJ" label="Travail" /> : null,
    swim && sess.strava_swolf != null ? <Tuile key="sw" value={`${Math.round(sess.strava_swolf)}`} label="SWOLF" /> : null,
    sess.strava_avg_hr != null ? <Tuile key="fc" value={`${Math.round(sess.strava_avg_hr)}`} label="Cœur moy." /> : null,
    hrMax != null && hrMax > 0 ? <Tuile key="fcm" value={`${hrMax}`} label="Cœur max" /> : null,
    !swim && sess.strava_elevation != null && sess.strava_elevation > 0 ? <Tuile key="dp" value={`${Math.round(sess.strava_elevation)}`} unit=" m" label="D+" /> : null,
    cadence != null && cadence > 0 ? <Tuile key="cad" value={`${cadence}`} label={swim ? "Coups/min" : "Cadence"} /> : null,
    sess.strava_tss != null ? <Tuile key="ch" value={`${Math.round(sess.strava_tss)}`} label="Charge" /> : null,
    sess.strava_hr_drift != null && reading?.driftWord ? <Tuile key="der" value={`${sess.strava_hr_drift > 0 ? "+" : ""}${virgule(sess.strava_hr_drift)}`} unit=" %" label="Dérive" tag={reading.driftWord} /> : null,
  ].filter(Boolean);
  return (
    <div className="space-y-4">
      {reading && <LectureCard r={reading} force={salle} coach={coach} onPickType={coach ? undefined : onType} />}
      {tuiles.length > 0 && <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">{tuiles}</div>}
      {s && !salle && (aPuissance || aDessin) && (
        <section className={`${CARTE} p-4`}>
          <h3 className="text-[15px] font-extrabold text-slate-800 mb-2">{aDessin ? "Prévu et fait" : coach ? "Sa sortie" : "Ta sortie"}</h3>
          <Superposition workoutText={sess.workout_text} ftp={velo ? ftp : null} t={s.t} watts={s.watts} hr={s.hr} soi={!coach} />
          {run ? <AlluresTenues workoutText={sess.workout_text} tours={s.laps} t={s.t} v={s.v} /> : null}
        </section>
      )}
    </div>
  );
}

/** La partie basse : temps intermédiaires, courbes, zones. */
export function AnalyseCourbes({ sess, s }: { sess: Seance; s: Courbes | null | undefined }) {
  const kind = kindOf(sess.sport);
  const swim = kind === "swim", velo = kind === "velo", trail = kind === "trail", run = kind === "run" || trail;
  const seg = swim ? 100 : 1000;
  const splits = useMemo(() => (s ? computeSplits(s.d, s.t, s.hr, s.alt, seg) : []), [s, seg]);
  const maxSpeed = splits.length ? Math.max(...splits.map((r) => seg / r.pace)) : 1;
  // Une longue sortie fait vite 30 lignes : les 10 premières, le reste sur demande.
  const [tousKm, setTousKm] = useState(false);
  if (!s) return null;
  const t = s.t ?? [];
  const hrMax = s.hr?.length ? Math.max(...s.hr) : null;
  const maxW = s.watts?.length ? Math.max(...s.watts) : null;
  const cadMult = run && s.avg_cadence != null && s.avg_cadence < 120 ? 2 : 1;
  const cadence = s.avg_cadence != null ? Math.round(s.avg_cadence * cadMult) : null;
  const moving = s.v?.filter((x) => x > 0.8) ?? [];
  const avgSpeedKmh = moving.length ? Math.round((moving.reduce((a, b) => a + b, 0) / moving.length) * 36) / 10 : null;
  const maxKmh = s.v?.length ? Math.round(Math.max(...s.v) * 36) / 10 : null;
  // Altitude plate (salle, home-trainer, piste) : une courbe sans relief ne dit rien (comme l'app).
  const altUtile = !!s.alt?.length && Math.max(...s.alt) - Math.min(...s.alt) >= 5;
  const maxAlt = s.alt?.length ? Math.round(Math.max(...s.alt)) : null;
  const avgGapPace = s.gap ? (() => { const p = s.gap.filter((x) => x > 0.5); return p.length ? Math.round(1000 / (p.reduce((a, b) => a + b, 0) / p.length)) : null; })() : null;
  const aW = !!s.watts?.some((w) => w > 0), aV = !!s.v?.some((x) => x > 0), aCad = !!s.cad?.some((x) => x > 0), aFc = !!s.hr?.some((x) => x > 0);
  const tiz = Array.isArray(sess.strava_time_in_zone) && (sess.strava_time_in_zone as number[]).some((z) => z > 0) ? (sess.strava_time_in_zone as number[]) : null;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {velo && s.power_curve && <CourbePuissance curve={s.power_curve} />}
        {velo && aW && <Graphe titre="Puissance" unite="W" note={`Moy ${sess.strava_avg_watts != null ? Math.round(sess.strava_avg_watts) : "–"} · Max ${maxW ?? "–"}`} t={t} valeurs={s.watts!} couleur={C.power} moyenne={sess.strava_avg_watts} />}
        {velo && aV && <Graphe titre="Vitesse" unite="km/h" note={`Moy ${avgSpeedKmh != null ? virgule(avgSpeedKmh) : "–"} · Max ${maxKmh != null ? virgule(maxKmh) : "–"}`} t={t} valeurs={s.v!.map((ms) => Math.round(ms * 36) / 10)} couleur={C.pace} moyenne={avgSpeedKmh} />}
        {run && aV && <Graphe titre="Allure" unite="min/km" note={s.avg_pace != null ? `Moy ${mmss(s.avg_pace)}` : undefined} t={t} valeurs={paceSeries(s.v!)} couleur={C.pace} format={mmss} moyenne={s.avg_pace} />}
        {trail && s.gap && <Graphe titre="Allure ajustée pente" unite="min/km" note={avgGapPace != null ? `Moy ${mmss(avgGapPace)}` : undefined} t={t} valeurs={paceSeries(s.gap)} couleur={C.gap} format={mmss} moyenne={avgGapPace} />}
        {swim && aV && <Graphe titre="Allure" unite="/100m" note={sess.strava_pace_100 != null ? `Moy ${mmss(sess.strava_pace_100)}` : undefined} t={t} valeurs={paceSeries(s.v!, 100)} couleur={C.pace} format={mmss} moyenne={sess.strava_pace_100} />}
        {aFc && <Graphe titre="Fréquence cardiaque" unite="bpm" note={`Moy ${sess.strava_avg_hr != null ? Math.round(sess.strava_avg_hr) : "–"} · Max ${hrMax ?? "–"}`} t={t} valeurs={s.hr!} couleur={C.hr} moyenne={sess.strava_avg_hr} />}
        {aCad && <Graphe titre="Cadence" unite={swim ? "coups/min" : run ? "pas/min" : "tr/min"} note={cadence != null ? `Moy ${cadence}` : undefined} t={t} valeurs={s.cad!.map((c) => c * cadMult)} couleur={C.cad} moyenne={cadence} />}
        {!swim && altUtile && <Graphe titre="Altitude" unite="m" note={`${sess.strava_elevation != null ? `D+ ${Math.round(sess.strava_elevation)} · ` : ""}Max ${maxAlt ?? "–"}`} t={t} valeurs={s.alt!} couleur={C.alt} sansMoyenne />}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {tiz && (
          <section className={`${CARTE} p-4`}>
            <h3 className="text-[15px] font-extrabold text-slate-800 mb-2.5">Zones de fréquence cardiaque</h3>
            {(() => {
              const total = tiz.reduce((a, b) => a + b, 0) || 1;
              const zc = ["#93c5fd", "#22c55e", "#f59e0b", "#f97316", "#ef4444"];
              return tiz.map((sec, i) => {
                const pct = Math.round((sec / total) * 100);
                return (
                  <div key={i} className="flex items-center gap-2 mb-2">
                    <span className="w-7 text-xs font-extrabold text-slate-500">Z{i + 1}</span>
                    <div className="flex-1 h-4 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(pct, 1)}%`, background: zc[i % zc.length] }} /></div>
                    <span className="w-20 text-right text-xs text-slate-500">{pct} % · {Math.round(sec / 60)}′</span>
                  </div>
                );
              });
            })()}
          </section>
        )}
        {splits.length > 0 && (
          <section className={`${CARTE} p-4`}>
            <h3 className="text-[15px] font-extrabold text-slate-800 mb-2">Temps intermédiaires</h3>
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
          </section>
        )}
      </div>
    </div>
  );
}
