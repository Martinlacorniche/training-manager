"use client";
// Le mois de l'athlète (24/12/2026), comme la vue « Mois » de l'app. Sur grand écran, chaque séance a son nom
// et s'ouvre ; sur téléphone, des points, et toucher un jour ouvre sa semaine.
import { useEffect, useMemo, useState } from "react";
import dayjs, { type Dayjs } from "dayjs";
import { FlagCheckered, Moon, Plus } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";
import { superposerAdaptees } from "../grossesse";
import { SPORT_COULEUR, SPORT_NOM } from "../commun";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ligne = Record<string, any> & { id: string; date: string };
const lundiDe = (d: Dayjs) => d.subtract((d.day() + 6) % 7, "day");

export default function VueMois({ athleteId, mois, relire, onSeance, onAbsence, onAjouter, onSemaine }: {
  athleteId: string; mois: Dayjs; relire: number;
  onSeance: (s: Ligne) => void; onAbsence: (a: Ligne) => void; onAjouter: (jour: string) => void; onSemaine: (jour: string) => void;
}) {
  const cle = mois.format("YYYY-MM");
  const jours = useMemo(() => {
    const premier = dayjs(`${cle}-01`), debut = lundiDe(premier);
    const n = Math.ceil((((premier.day() + 6) % 7) + premier.daysInMonth()) / 7) * 7;
    return Array.from({ length: n }, (_, i) => debut.add(i, "day"));
  }, [cle]);
  const [lu, setLu] = useState<{ cle: string; seances: Ligne[]; absences: Ligne[] } | null>(null);
  useEffect(() => {
    let annule = false;
    (async () => {
      const du = jours[0].format("YYYY-MM-DD"), au = jours[jours.length - 1].format("YYYY-MM-DD");
      const [s, a] = await Promise.all([
        supabase.from("sessions").select("*").eq("user_id", athleteId).gte("date", du).lte("date", au),
        supabase.from("absences_competitions").select("*").eq("user_id", athleteId).gte("date", du).lte("date", au),
      ]);
      if (s.error || a.error) return;   // hors réseau : on garde ce qui est à l'écran
      const seances = await superposerAdaptees((s.data ?? []) as never[]).catch(() => s.data ?? []);
      if (!annule) setLu({ cle, seances: seances as Ligne[], absences: (a.data ?? []) as Ligne[] });
    })();
    return () => { annule = true; };
  }, [athleteId, cle, jours, relire]);

  const auj = dayjs().format("YYYY-MM-DD");
  const pret = lu?.cle === cle;
  return (
    <div className={pret ? "" : "opacity-50"}>
      <div className="grid grid-cols-7 gap-1 md:gap-2 mb-1">
        {["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((j) => <div key={j} className="text-center text-xs font-bold uppercase text-slate-400">{j}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1 md:gap-2">
        {jours.map((d) => {
          const iso = d.format("YYYY-MM-DD"), dedans = d.format("YYYY-MM") === cle;
          const seances = pret ? lu.seances.filter((x) => x.date === iso) : [], absences = pret ? lu.absences.filter((x) => x.date === iso) : [];
          return (
            <div key={iso} className={`group min-w-0 rounded-xl border p-1 md:p-1.5 min-h-[58px] md:min-h-[104px] ${iso === auj ? "bg-blue-50/70 border-blue-300" : "bg-white border-slate-200"} ${dedans ? "" : "opacity-40"}`}>
              <div className="flex items-center justify-between">
                <button onClick={() => onSemaine(iso)} title="Voir la semaine" className={`w-full md:w-auto rounded px-1 text-center text-xs font-extrabold hover:text-blue-600 ${iso === auj ? "text-blue-700" : "text-slate-500"}`}>{d.date()}</button>
                <button onClick={() => onAjouter(iso)} aria-label="Ajouter" className="hidden md:block rounded p-0.5 text-slate-300 opacity-0 transition group-hover:opacity-100 focus:opacity-100 hover:text-emerald-600"><Plus size={14} /></button>
              </div>
              <button onClick={() => onSemaine(iso)} aria-label={`Semaine du ${d.format("D MMMM")}`} className="flex min-h-[26px] w-full flex-wrap content-start justify-center gap-1 pt-1.5 md:hidden">
                {absences.some((a) => a.type === "competition") && <FlagCheckered size={12} weight="fill" className="text-amber-700" />}
                {seances.slice(0, 3).map((s) => {
                  const c = SPORT_COULEUR[s.sport ?? "Autre"] ?? SPORT_COULEUR.Autre;
                  return <span key={s.id} className="h-2 w-2 rounded-full" style={{ background: s.status === "valide" ? c : "transparent", border: `1.5px solid ${c}` }} />;
                })}
              </button>
              <div className="mt-1 hidden space-y-1 md:block">
                {absences.map((a) => (
                  <button key={a.id} onClick={() => onAbsence(a)} className={`flex w-full items-center gap-1 rounded-md px-1.5 py-1 text-left text-xs font-bold ${a.type === "competition" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"}`}>
                    {a.type === "competition" ? <FlagCheckered size={12} weight="fill" className="shrink-0" /> : <Moon size={12} className="shrink-0" />}
                    <span className="truncate">{a.type === "competition" ? a.name || "Course" : "Repos"}</span>
                  </button>
                ))}
                {seances.map((s) => {
                  const c = SPORT_COULEUR[s.sport ?? "Autre"] ?? SPORT_COULEUR.Autre, faite = s.status === "valide";
                  const nom = s.title || SPORT_NOM[s.sport ?? "Autre"] || s.sport;
                  return (
                    <button key={s.id} onClick={() => onSeance(s)} title={nom} className="flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-xs font-bold text-slate-700 hover:brightness-95" style={{ background: c + "1f" }}>
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: faite ? c : "transparent", border: `1.5px solid ${c}` }} />
                      <span className="truncate">{nom}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
