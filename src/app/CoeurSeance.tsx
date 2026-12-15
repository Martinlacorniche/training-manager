"use client";
// La courbe du cœur d'une séance salle ou chrono (15/12/2026), pendant de
// components/CoeurSeance.tsx de l'app : la piste gardée par l'app (un point toutes
// les 5 s), les séries ou les exercices marqués, les zones en fond, le temps en zone.
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { PAS_PISTE_MS, tempsEnZones } from "./coeur";

const ZC = ["#93c5fd", "#22c55e", "#f59e0b", "#f97316", "#ef4444"];
const HAUT = 130;

export default function CoeurSeance({ piste, debut, marques, userId }: { piste: number[]; debut: number; marques: { debut?: number; fin: number }[]; userId?: string | null }) {
  const [bornes, setBornes] = useState<number[]>([]);
  const [w, setW] = useState(0);
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!userId) return;
    let vivant = true;
    supabase.from("athlete_metrics").select("hr_zones").eq("user_id", userId).maybeSingle()
      .then(({ data }) => { if (vivant && Array.isArray(data?.hr_zones)) setBornes(data.hr_zones.map(Number).filter((n: number) => Number.isFinite(n))); });
    return () => { vivant = false; };
  }, [userId]);
  const zones = useMemo(() => tempsEnZones(piste, bornes), [piste, bornes]);
  const vals = piste.filter((v) => v > 0);
  if (vals.length < 3) return null;
  const bas = Math.min(...vals) - 5, hautV = Math.max(...vals) + 5;
  const dureeMs = piste.length * PAS_PISTE_MS;
  const x = (ms: number) => (Math.max(0, Math.min(dureeMs, ms)) / dureeMs) * w;
  const y = (bpm: number) => HAUT - ((bpm - bas) / (hautV - bas)) * HAUT;
  let d = "", trou = true;
  piste.forEach((v, i) => {
    if (!v) { trou = true; return; }
    d += `${trou ? "M" : "L"}${x((i + 0.5) * PAS_PISTE_MS).toFixed(1)},${y(v).toFixed(1)} `;
    trou = false;
  });
  const moy = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  const total = zones.reduce((a, b) => a + b, 0) || 1;
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4">
      <div className="flex items-baseline justify-between mb-2">
        <h3 className="font-bold text-slate-800">Le cœur</h3>
        <span className="text-[13px] font-extrabold text-slate-500">moy {moy} · max {Math.max(...vals)} bpm</span>
      </div>
      <div ref={boite} style={{ height: HAUT }}>
        {w > 0 && (
          <svg width={w} height={HAUT}>
            {bornes.map((b, i) => {
              const yH = y(Math.min(hautV, bornes[i + 1] ?? hautV)), yB = y(Math.max(bas, b));
              return yB > yH ? <rect key={`z${i}`} x={0} y={yH} width={w} height={yB - yH} fill={ZC[i % ZC.length]} opacity={0.12} /> : null;
            })}
            {marques.map((m, i) => (m.debut != null
              ? <rect key={`m${i}`} x={x(m.debut - debut)} y={0} width={Math.max(1, x(m.fin - debut) - x(m.debut - debut))} height={HAUT} fill="#2563eb" opacity={0.1} />
              : <line key={`m${i}`} x1={x(m.fin - debut)} x2={x(m.fin - debut)} y1={HAUT - 10} y2={HAUT} stroke="#2563eb" strokeWidth={2} opacity={0.6} />))}
            <path d={d} stroke="#e11d48" strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <div className="flex justify-between mt-1 text-[11.5px] font-bold text-slate-500">
        <span>0</span>
        <span>{marques.length && marques[0].debut == null ? "les traits bleus : la fin de chaque série" : "en bleu : les exercices"}</span>
        <span>{Math.round(dureeMs / 60000)} min</span>
      </div>
      {bornes.length > 0 && zones.some((z) => z > 0) && (
        <div className="mt-3 space-y-1.5">
          <p className="text-xs font-extrabold tracking-wider text-slate-500">TEMPS DANS CHAQUE ZONE</p>
          {zones.map((sec, i) => {
            const pct = Math.round((sec / total) * 100);
            return (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className="w-7 font-extrabold text-slate-500">Z{i + 1}</span>
                <div className="flex-1 h-3.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-3.5 rounded-full" style={{ background: ZC[i % ZC.length], width: `${Math.max(pct, sec > 0 ? 2 : 0)}%` }} /></div>
                <span className="w-16 text-right text-slate-500">{pct}% · {Math.round(sec / 60)}′</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
