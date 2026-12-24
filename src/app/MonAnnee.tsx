"use client";
// « Mon année » (24/12/2026) : une barre par mois, toucher un mois montre ses sports.
// Pendant web de App-Coach/components/VolumeAnnee.tsx. Le coach garde ses semaines (VolumeAnnee.tsx).
import { useEffect, useMemo, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";
import { SPORT_COULEUR } from "./commun";
import { heures, MOIS, NOM_GROUPE, volumeAnnee, type Ligne } from "./volume-annee";

export default function MonAnnee({ userId }: { userId: string }) {
  const cetteAnnee = new Date().getFullYear();
  const [annee, setAnnee] = useState(cetteAnnee);
  const [lu, setLu] = useState<{ annee: number; lignes: Ligne[] } | null>(null);
  const [touche, setTouche] = useState<number | null>(null);
  useEffect(() => {
    let vivant = true;
    supabase.from("sessions").select("date, planned_hour, sport").eq("user_id", userId).eq("status", "valide")
      .gte("date", `${annee}-01-01`).lte("date", `${annee}-12-31`)
      .then(({ data, error }) => { if (vivant && !error) setLu({ annee, lignes: (data ?? []) as Ligne[] }); });
    return () => { vivant = false; };
  }, [userId, annee]);
  const pret = lu?.annee === annee;
  const { mois, total, dernier } = useMemo(() => volumeAnnee(pret ? lu.lignes : [], annee), [pret, lu, annee]);
  const max = Math.max(1, ...mois.map((m) => m.total));
  const choisi = touche ?? dernier, vu = choisi != null ? mois[choisi] : null;
  const aller = (a: number) => { setTouche(null); setAnnee(a); };
  return (
    <section className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-1">
        <div className="flex-1">
          <h2 className="text-lg font-extrabold">Mon année</h2>
          <p className="text-sm font-bold text-slate-500">{!pret ? "Chargement…" : total > 0 ? `${heures(total)} de sport` : "Rien cette année-là"}</p>
        </div>
        <button aria-label="Année précédente" onClick={() => aller(annee - 1)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><CaretLeft size={18} weight="bold" /></button>
        <span className="min-w-11 text-center font-extrabold">{annee}</span>
        <button aria-label="Année suivante" disabled={annee >= cetteAnnee} onClick={() => aller(annee + 1)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-25"><CaretRight size={18} weight="bold" /></button>
      </div>
      <div className="mt-4 flex gap-1.5 md:gap-2.5">
        {mois.map((m, i) => (
          <button key={i} aria-label={`${MOIS[i]} : ${heures(m.total)}`} aria-pressed={i === choisi} onClick={() => setTouche(i)} className={`group flex h-[170px] min-w-0 flex-1 flex-col justify-end text-center text-xs font-extrabold ${i === choisi ? "text-slate-900" : "text-slate-500"}`}>
            <span className="mb-1">{m.total >= 0.5 ? Math.round(m.total) : ""}</span>
            <span className={`block rounded-lg transition ${i === choisi ? "bg-slate-900" : "bg-blue-600/20 group-hover:bg-blue-600/35"}`} style={{ height: Math.max(4, (m.total / max) * 125) }} />
            <span className="mt-1">{MOIS[i][0]}</span>
          </button>
        ))}
      </div>
      {vu && choisi != null && (
        <div className="mt-4 space-y-2">
          <h3 className="font-extrabold">{MOIS[choisi]} : {vu.total > 0 ? heures(vu.total) : "rien"}</h3>
          {vu.parts.map((p) => (
            <div key={p.g} className="flex items-center gap-2 text-sm font-bold">
              <span className="w-20">{NOM_GROUPE[p.g]}</span>
              <span className="flex-1"><span className="block h-2.5 min-w-2.5 rounded-full" style={{ width: `${(p.h / vu.total) * 100}%`, background: `${SPORT_COULEUR[p.g]}88` }} /></span>
              <span className="w-14 text-right font-extrabold">{heures(p.h)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
