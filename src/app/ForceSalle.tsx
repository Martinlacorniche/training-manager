"use client";
// Force en salle (09/12/2026), pendant de app/forces.tsx et de
// components/coach/ForceSalle.tsx de l'app : la table `forces`, remplie par les
// séances salle de l'app. Lecture seule. Table absente ou vide : rien ne s'affiche.
import { useEffect, useState } from "react";
import dayjs from "dayjs";
import "dayjs/locale/fr";
import { supabase } from "@/lib/supabaseClient";
import { chargeVisee } from "./salle";
import { NOMS_MOUVEMENTS } from "./mouvements-noms";
import CarteMuscles from "./CarteMuscles";
import { depuisSalle } from "./muscles";
import { bilanSalle, resumeSalle, type SeanceAvant, type LigneBilan } from "./salle-bilan";
import { Vignettes4, type Carre } from "./AnalyseSeance";
import Mouvement from "./Mouvement";
import { MOUVEMENTS } from "./mouvements";
import { Barbell, Clock, Heartbeat, Smiley, TrendUp } from "@phosphor-icons/react";
import { resoudreLabel } from "./mouvements-resolution";
import CoeurSeance from "./CoeurSeance";

type Ligne = { mouvement: string; max_kg: number; source: string; maj: string };
export const nomMouvement = (id: string) => { if (NOMS_MOUVEMENTS[id]) return NOMS_MOUVEMENTS[id]; const t = id.replace(/-/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };
const kg = (v: number) => `${String(Math.round(v * 10) / 10).replace(".", ",")} kg`;

function useForces(userId: string | undefined) {
  const [lignes, setLignes] = useState<Ligne[]>([]);
  useEffect(() => {
    if (!userId) return;
    let vivant = true;
    supabase.from("forces").select("mouvement, max_kg, source, maj").eq("user_id", userId).order("maj", { ascending: false })
      .then(({ data, error }) => { if (vivant) setLignes(error || !data ? [] : data.map((r: any) => ({ ...r, max_kg: Number(r.max_kg) }))); },
        () => { if (vivant) setLignes([]); });
    return () => { vivant = false; };
  }, [userId]);
  return lignes;
}

/** Côté athlète : « Ma force en salle », avec les charges pour 6, 8 et 10 répétitions. */
export function MaForceSalle({ userId }: { userId: string | undefined }) {
  const lignes = useForces(userId);
  if (!lignes.length) return null;
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
      <h2 className="font-bold text-slate-800">Ma force en salle</h2>
      <p className="text-sm font-semibold text-slate-500">Ta force, c&apos;est le plus lourd que tu pourrais soulever une seule fois. On ne le teste jamais : elle se calcule avec tes séries, dans l&apos;app.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-extrabold tracking-wider text-slate-400">
              <th className="py-1 pr-3">MOUVEMENT</th><th className="py-1 px-2 text-right">FORCE</th>
              <th className="py-1 px-2 text-right">6 RÉP</th><th className="py-1 px-2 text-right">8 RÉP</th><th className="py-1 pl-2 text-right">10 RÉP</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.mouvement} className="border-t border-slate-100">
                <td className="py-1.5 pr-3 font-bold text-slate-800">{nomMouvement(l.mouvement)}
                  <span className="block text-xs font-semibold text-slate-400">{l.source === "manuel" ? "corrigée à la main" : "d'après tes séries"} · {dayjs(l.maj).locale("fr").format("D MMM YYYY")}</span>
                </td>
                <td className="py-1.5 px-2 text-right font-extrabold text-slate-800 whitespace-nowrap">{kg(l.max_kg)}</td>
                {[6, 8, 10].map((r) => <td key={r} className="py-1.5 px-2 text-right font-bold text-slate-600 whitespace-nowrap">{kg(chargeVisee(l.max_kg, r, 0))}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Côté coach : liste compacte « Force en salle » d'un athlète. */
export function ForceSalleCoach({ userId }: { userId: string | undefined }) {
  const lignes = useForces(userId);
  if (!lignes.length) return null;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm">
      <b className="text-slate-800">Force en salle</b>
      <ul className="mt-1 space-y-0.5">
        {lignes.map((l) => (
          <li key={l.mouvement} className="flex items-baseline gap-2 font-semibold text-slate-600">
            <span className="flex-1 min-w-0 truncate">{nomMouvement(l.mouvement)}</span>
            <span className="font-extrabold text-slate-800 whitespace-nowrap">{kg(l.max_kg)}</span>
            <span className="w-14 text-right text-xs text-slate-400">{dayjs(l.maj).locale("fr").format("D MMM")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Serie = { mouvement?: string; nom?: string; kg: number; reps: number };

const nbKg = (v: number) => String(Math.round(v * 10) / 10).replace(".", ",");
const dureeSalle = (ms: number) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`; };
// Au poids du corps (kg 0, 18/12/2026) : juste le nombre, jamais « 0 kg ».
const detailSeries = (series: Serie[]) => series.map((s, i) => (!(s.kg > 0) ? `${s.reps}` : i === 0 || s.kg !== series[i - 1].kg ? `${nbKg(s.kg)} kg × ${s.reps}` : `${nbKg(s.kg)} × ${s.reps}`)).join(" · ");

const ORANGE = "#d97706";

/** Une machine = une case : le geste, la charge, ce qu'elle a gagné, ses séries. Au clic, le détail. */
function CaseMachine({ l, seule }: { l: LigneBilan; seule: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const fait = l.series.length > 0;
  const id = resoudreLabel(l.nom.toUpperCase(), "work")?.id;
  const m = MOUVEMENTS.find((x) => x.id === l.cle) ?? MOUVEMENTS.find((x) => x.id === id);
  const gain = fait && l.avant && l.sens === "monte" ? l.kg - l.avant.kg : 0;
  return (
    <button type="button" disabled={!fait} onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert}
      className={`flex min-w-0 flex-col items-center rounded-2xl bg-white/70 px-2 py-3 text-center ${fait ? "hover:bg-white" : "opacity-60"} ${seule ? "max-sm:col-span-2" : ""}`}>
      <div className="flex h-[68px] items-center justify-center">
        {m && <Mouvement m={m} largeur={104} couleur={fait ? "#334155" : "#94a3b8"} accent={ORANGE} fond="#fff" actif={false} />}
      </div>
      <div className="line-clamp-2 min-h-[2.2em] text-[12.5px] font-bold leading-tight text-slate-600">{l.nom}</div>
      <div className="flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="text-xl font-extrabold text-slate-900">{fait ? (l.kg > 0 ? `${nbKg(l.kg)} kg` : `${Math.max(...l.series.map((s) => s.reps))} fois`) : "–"}</span>
        {gain > 0 && <span className="text-sm font-extrabold text-green-700">+{nbKg(gain)}</span>}
      </div>
      <div className="mt-1.5 flex flex-wrap justify-center gap-1">
        {l.carres.filter((c) => c !== "montee").map((c, i) => <span key={i} className="h-2.5 w-2.5 rounded-full" style={c === "vide" ? { border: "2px solid #cbd5e1" } : { background: ORANGE, opacity: c === "plus" ? 0.45 : 1 }} />)}
      </div>
      {ouvert && <div className="mt-2 text-xs font-semibold text-slate-500">{detailSeries(l.series)}</div>}
    </button>
  );
}

/** Le bilan de la salle (22/12/2026, Martin : « trop de texte ») : la réponse, une case par machine, quatre vignettes.
 *  Pendant de components/BilanSalle.tsx de l'app. Même vue pour le coach. */
export function BilanSalle({ salle, userId, date, plan, titre, rpe }: { salle: any; coach?: boolean; userId?: string | null; date?: string | null; plan?: string | null; titre?: string | null; rpe?: number | null }) {
  const [avant, setAvant] = useState<SeanceAvant[]>([]);
  useEffect(() => {
    if (!userId || !date) return;
    let vivant = true;
    supabase.from("sessions").select("date, salle").eq("user_id", userId).lt("date", date).not("salle", "is", null)
      .order("date", { ascending: false }).limit(30)
      .then(({ data }) => { if (vivant) setAvant((data ?? []).map((d: any) => ({ date: d.date, series: d.salle?.series ?? [] }))); });
    return () => { vivant = false; };
  }, [userId, date]);
  const series: Serie[] = Array.isArray(salle?.series) ? salle.series.filter((s: any) => s && s.kg >= 0 && s.reps > 0) : [];
  if (!series.length) return null;
  const b = bilanSalle(series, avant, plan, titre, (nom) => resoudreLabel(nom.toUpperCase(), "work")?.id);
  b.lignes = b.lignes.map((l) => ({ ...l, nom: l.series[0]?.nom || (l.series.length ? nomMouvement(l.cle) : l.nom) }));
  const r = resumeSalle(b, series, salle);
  const vignettes = ([
    r.minutes ? { I: Clock, couleur: "#2563eb", titre: "Durée", valeur: dureeSalle(r.minutes * 60000), mini: { part: 1 } } : null,
    rpe != null ? { I: Smiley, couleur: "#f59e0b", titre: "Ressenti", valeur: `${rpe}/10`, mini: { crans: Number(rpe) } } : null,
    r.tonnage > 0 ? { I: Barbell, couleur: "#7c3aed", titre: "Soulevé", valeur: r.souleve, mini: { barres: r.charges } } : null,
    r.fcMoy ? { I: Heartbeat, couleur: "#ef4444", titre: "Cœur", valeur: `${r.fcMoy}`, mini: { serie: r.fc } }
      : r.compares > 0 && r.hausses > 0 ? { I: TrendUp, couleur: "#16a34a", titre: "Plus lourd", valeur: `${r.hausses} sur ${r.compares}`, mini: { part: r.hausses / r.compares } } : null,
  ] as (Carre | null)[]).filter((x): x is Carre => !!x);
  return (
    <>
      <section className="space-y-3 rounded-[26px] p-4 sm:p-5" style={{ background: "linear-gradient(135deg, #f59e0b2e, #f59e0b12)" }}>
        <h2 className="text-[25px] font-extrabold leading-tight text-slate-900">{r.titre}</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{b.lignes.map((l, i) => <CaseMachine key={l.cle} l={l} seule={i === b.lignes.length - 1 && i % 2 === 0} />)}</div>
      </section>
      <Vignettes4 v={vignettes} />
      {Array.isArray(salle.fc) && <CoeurSeance piste={salle.fc} debut={salle.debut} marques={salle.series.map((x: any) => ({ fin: x.fin })).filter((m: any) => m.fin > 0)} userId={userId} />}
      <CarteMuscles score={depuisSalle(series)} userId={userId} />
    </>
  );
}
