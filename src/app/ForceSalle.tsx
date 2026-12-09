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

/** « Ce que tu as soulevé » : séries par exercice, total soulevé, cœur. */
export function BilanSalle({ salle, coach, userId }: { salle: any; coach?: boolean; userId?: string | null }) {
  const series: Serie[] = Array.isArray(salle?.series) ? salle.series.filter((s: any) => s && s.kg >= 0 && s.reps > 0) : [];
  if (!series.length) return null;
  const groupes: { cle: string; nom: string; series: Serie[] }[] = [];
  for (const s of series) {
    const cle = s.mouvement || s.nom || "?";
    let g = groupes.find((x) => x.cle === cle);
    if (!g) { g = { cle, nom: s.nom || nomMouvement(s.mouvement || "exercice"), series: [] }; groupes.push(g); }
    g.series.push(s);
  }
  const tonnage = Number.isFinite(salle.tonnage) ? Number(salle.tonnage) : Math.round(series.reduce((a, s) => a + s.kg * s.reps, 0));
  const nb = (v: number) => String(Math.round(v * 10) / 10).replace(".", ",");
  const fcMoy = salle.fcMoy > 0 ? Math.round(salle.fcMoy) : null;
  const fcMax = salle.fcMax > 0 ? Math.round(salle.fcMax) : null;
  return (
    <>
    <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
      <h3 className="font-bold text-slate-800">{coach ? "Ce qui a été soulevé" : "Ce que tu as soulevé"}</h3>
      {groupes.map((g) => (
        <div key={g.cle}>
          <p className="text-sm font-extrabold text-slate-800">{g.nom}</p>
          <p className="text-sm font-semibold text-slate-600">
            {g.series.map((s, i) => (i === 0 || s.kg !== g.series[i - 1].kg ? `${nb(s.kg)} kg × ${s.reps}` : `${nb(s.kg)} × ${s.reps}`)).join(" · ")}
          </p>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <span className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-sm font-extrabold text-slate-700">Total soulevé : {tonnage.toLocaleString("fr-FR")} kg</span>
        {fcMoy != null && <span className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-sm font-extrabold text-slate-700">Cœur {fcMoy}{fcMax != null ? ` · max ${fcMax}` : ""} bpm</span>}
      </div>
    </section>
    {/* Les muscles travaillés (09/12/2026) : chaque série faite compte. */}
    <CarteMuscles score={depuisSalle(salle.series)} userId={userId} />
    </>
  );
}
