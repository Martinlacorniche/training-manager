"use client";
// La dose du jour d'une séance chrono (15/12/2026), pendant de components/BilanChrono.tsx
// de l'app : prévu contre fait tour par tour, le temps tenu, le cœur, les muscles et
// ce qu'ils apportent en course, à vélo et dans l'eau. Phrases sans « tu ».
import { bilanChrono, type LigneChrono } from "./chrono-bilan";
import { pourSports } from "./salle-bilan";
import { niveauxMuscles } from "./muscles";
import CarteMuscles, { musclesDuChrono } from "./CarteMuscles";
import CoeurSeance from "./CoeurSeance";

const NIVEAU_FOND = ["#e2e8f0", "#fed7aa", "#fdba74", "#f97316", "#c2410c"];
const duree = (ms: number) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`; };
const secondes = (s: number) => (s >= 90 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}` : `${s} s`);
const joli = (label: string) => { const t = label.toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
const liste = (v: number[]) => (v.length <= 1 ? `${v[0] ?? 0} s` : `${v.slice(0, -1).join(", ")} et ${v[v.length - 1]} s`);

function Carre({ plein, petit, rang }: { plein: boolean; petit?: boolean; rang: number }) {
  return <span className={`inline-block rounded-md ${petit ? "w-3.5 h-3.5" : "w-[22px] h-[22px]"} ${plein ? "bg-blue-600 carre-salle" : "border-2 border-slate-300"}`} style={{ animationDelay: `${120 + rang * 70}ms` }} />;
}

function Ligne({ l, rang0 }: { l: LigneChrono; rang0: number }) {
  const fait = l.tenus.length > 0;
  const plein = l.prevues > 0 && l.faites >= l.prevues;
  const max = Math.max(1, l.prevuS ?? 0, ...l.tenus);
  return (
    <div className={`border-t border-slate-100 py-3 space-y-1.5 ${fait ? "" : "opacity-70"}`}>
      <p className="text-[15px] font-extrabold text-slate-800">{joli(l.label)}</p>
      {l.prevues > 0 && <div className="flex flex-wrap gap-1.5">{Array.from({ length: l.prevues }, (_, i) => <Carre key={i} plein={i < l.faites} rang={rang0 + i} />)}</div>}
      {fait && (
        <div className="flex items-end gap-1 h-[30px]">
          {l.tenus.map((s, i) => <span key={i} className={`inline-block w-4 rounded ${l.prevuS && s >= l.prevuS - 2 ? "bg-blue-600" : "bg-blue-300"}`} style={{ height: Math.max(3, (s / max) * 30) }} />)}
        </div>
      )}
      <p className="text-sm font-semibold text-slate-600">
        {!fait ? "Pas fait cette fois." : <>{l.prevues > 0 && <span className={`font-black ${plein ? "text-green-600" : "text-slate-800"}`}>{l.faites} sur {l.prevues}</span>}{`${l.prevues ? ". " : ""}Tenu ${liste(l.tenus)}${l.prevuS ? `, pour ${l.prevuS} s prévues` : ""}.`}</>}
      </p>
    </div>
  );
}

export default function BilanChrono({ chrono, sequence, userId, coach }: { chrono: any; sequence: any; userId?: string | null; coach?: boolean }) {
  const etapes: any[] = Array.isArray(chrono?.etapes) ? chrono.etapes : [];
  if (!etapes.length) return null;
  const b = bilanChrono(sequence, etapes);
  const score = musclesDuChrono(etapes.map((e) => ({ type: "work", label: e.label, cue: e.cue ?? null })));
  const niveaux = niveauxMuscles(score) as Record<string, number>;
  const sports = pourSports(niveaux);
  const buste = Math.max(niveaux.abdos ?? 0, niveaux.obliques ?? 0, niveaux.lombaires ?? 0);
  const but = buste > 0 && buste >= Math.max(...Object.values(niveaux)) ? "Un buste solide garde la posture droite en course, sur le vélo et dans l'eau." : null;
  const tenu = etapes.reduce((a, e) => a + Math.max(0, (e.fin - e.debut) / 1000), 0);
  const fcMoy = chrono.fcMoy > 0 ? Math.round(chrono.fcMoy) : null;
  const fcMax = chrono.fcMax > 0 ? Math.round(chrono.fcMax) : null;
  const puces = [chrono.debut > 0 && chrono.fin > chrono.debut ? duree(chrono.fin - chrono.debut) : null, `${secondes(Math.round(tenu))} d'effort`,
    fcMoy != null ? `Cœur ${fcMoy}${fcMax != null ? ` · max ${fcMax}` : ""}` : null].filter(Boolean) as string[];
  let rang = 0, rangLigne = 0;
  return (
    <>
      <style>{`@keyframes carreSalle{from{opacity:0}to{opacity:1}}.carre-salle{opacity:0;animation:carreSalle .22s ease-out forwards}@media(prefers-reduced-motion:reduce){.carre-salle{animation:none;opacity:1}}`}</style>
      {but && <p className="text-2xl font-black text-slate-800 leading-tight">{but}</p>}
      <section className="bg-white rounded-2xl border border-slate-200 p-4">
        {b.dose ? (
          <>
            <p className="text-xs font-extrabold tracking-wider text-slate-500">LA DOSE DU JOUR</p>
            <div className="flex items-baseline gap-2">
              <span className="text-[44px] font-black text-slate-800">{b.dose.faites}</span>
              <span className="font-extrabold text-slate-600">{`exercice${b.dose.faites > 1 ? "s" : ""} sur ${b.dose.prevues}`}</span>
              <span className={`flex-1 text-right font-black ${b.dose.faites >= b.dose.prevues * 0.6 ? "text-green-600" : "text-slate-800"}`}>{b.dose.verdict}</span>
            </div>
            <div className="flex flex-wrap gap-2.5 my-2">{b.tours.map((t, i) => <div key={i} className="flex gap-[3px]">{t.map((p, j) => <Carre key={j} plein={p} petit rang={rang++} />)}</div>)}</div>
            <p className="text-sm font-semibold text-slate-600">{b.dose.detail}</p>
          </>
        ) : <p className="text-lg font-black text-slate-800">Séance faite : {etapes.length} exercice{etapes.length > 1 ? "s" : ""}.</p>}
        <div className="flex flex-wrap gap-2 mt-2.5">{puces.map((p) => <span key={p} className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-sm font-extrabold text-slate-700">{p}</span>)}</div>
      </section>
      <section className="bg-white rounded-2xl border border-slate-200 p-4">
        <h3 className="font-bold text-slate-800 mb-1">Exercice par exercice</h3>
        {b.lignes.map((l) => { const r = rangLigne; rangLigne += l.prevues; return <Ligne key={l.label} l={l} rang0={r} />; })}
      </section>
      {Array.isArray(chrono.fc) && <CoeurSeance piste={chrono.fc} debut={chrono.debut} marques={etapes.map((e) => ({ debut: e.debut, fin: e.fin }))} userId={userId} />}
      <CarteMuscles score={score} userId={userId} />
      {sports.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          <p className="text-xs font-extrabold tracking-wider text-slate-500">{coach ? "POUR SES SPORTS" : "POUR TES SPORTS"}</p>
          {sports.map((z) => (
            <p key={z.nom} className="flex items-center gap-2.5 text-sm font-semibold text-slate-600">
              <span className="inline-block w-3 h-3 rounded" style={{ background: NIVEAU_FOND[z.niveau] }} />
              <span><b className="font-black text-slate-800">{z.nom}</b> : {z.role}</span>
            </p>
          ))}
        </section>
      )}
    </>
  );
}
