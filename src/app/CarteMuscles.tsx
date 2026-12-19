"use client";
// « Les muscles travaillés » (09/12/2026) : la carte du corps, devant et
// derrière, d'une séance Muscu (mode salle) ou Renfo (chrono). Pendant de
// App-Coach/components/CarteMuscles.tsx. Même vue pour l'athlète et son coach.
// La silhouette suit le sexe du profil (profil_physique.sexe) ; inconnu : un
// petit choix « Homme / Femme », retenu dans le navigateur.
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { aDesMuscles, depuisChrono, niveauxMuscles, phraseMuscles, type ScoreMuscles, type Zone } from "./muscles";
import { CADRE, COULEURS_MUSCLES as C, formesCorps, type Sexe, type Vue } from "./carte-muscles";
import { resoudreLabel } from "./mouvements-resolution";

const CLE_SEXE = "carte_muscles_sexe";

/** Renfo : chaque étape de travail du chrono compte une série (mêmes mouvements que l'app pour les labels du catalogue). */
export const musclesDuChrono = (etapes: unknown) =>
  depuisChrono(Array.isArray(etapes) ? etapes : [], (label, _cue, type) => resoudreLabel(label, type)?.id);

function useSexe(userId: string | null | undefined) {
  const [profil, setProfil] = useState<Sexe | null>(null);
  // La carte ne s'affiche qu'une fois la séance chargée, côté navigateur : localStorage est là.
  const [choisi, setChoisi] = useState<Sexe>(() => {
    try { return typeof window !== "undefined" && localStorage.getItem(CLE_SEXE) === "F" ? "F" : "M"; } catch { return "M"; }
  });
  useEffect(() => {
    let vivant = true;
    if (userId) {
      // La RLS laisse lire le profil de l'athlète à son coach ; sinon on tombe sur le choix.
      supabase.from("profil_physique").select("sexe").eq("user_id", userId).maybeSingle()
        .then(({ data }) => { if (vivant && (data?.sexe === "M" || data?.sexe === "F")) setProfil(data.sexe); }, () => {});
    }
    return () => { vivant = false; };
  }, [userId]);
  const choisir = (s: Sexe) => { setChoisi(s); try { localStorage.setItem(CLE_SEXE, s); } catch { /* rien */ } };
  return { sexe: profil ?? choisi, connu: profil != null, choisir };
}

function Silhouette({ vue, niveaux, hauteur }: { vue: Vue; niveaux: ReturnType<typeof niveauxMuscles>; hauteur: number }) {
  return (
    <svg width={(hauteur * CADRE.l) / CADRE.h} height={hauteur} viewBox={`${CADRE.x} ${CADRE.y} ${CADRE.l} ${CADRE.h}`} aria-hidden>
      {vue.corps.map((d, i) => <path key={`c${i}`} d={d} fill={C.corps} />)}
      {vue.cheveux.map((d, i) => <path key={`h${i}`} d={d} fill={C.cheveux} />)}
      {vue.zones.map((z, i) => <path key={`z${i}`} d={z.d} fill={C.niveaux[niveaux[z.zone]]} stroke={C.trait} strokeWidth={0.7} strokeLinejoin="round" />)}
    </svg>
  );
}

export default function CarteMuscles({ score, userId, compact = false, souplesse }: {
  score: ScoreMuscles; userId?: string | null; compact?: boolean;
  /** La carte de la souplesse (19/12/2026) : niveaux, titre, phrase et légende donnés tels quels. */
  souplesse?: { niveaux: Record<Zone, 0 | 1 | 2 | 3 | 4>; titre: string; phrase: string; legende: string };
}) {
  const { sexe, connu, choisir } = useSexe(userId);
  const calcules = useMemo(() => niveauxMuscles(score), [score]);
  const phraseCalculee = useMemo(() => phraseMuscles(score), [score]);
  const niveaux = souplesse?.niveaux ?? calcules;
  const phrase = souplesse ? souplesse.phrase : phraseCalculee;
  if (souplesse ? !Object.values(souplesse.niveaux).some((n) => n > 0) : !aDesMuscles(score)) return null;
  const formes = formesCorps(sexe);
  const hauteur = compact ? 200 : 300;
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
      <h3 className="font-bold text-slate-800">{souplesse?.titre ?? "Les muscles travaillés"}</h3>
      {phrase && <p className="text-sm font-semibold text-slate-600">{phrase}</p>}
      <div className="flex justify-center gap-7" role="img" aria-label={phrase}>
        {([["DEVANT", formes.devant], ["DERRIÈRE", formes.derriere]] as const).map(([titre, vue]) => (
          <div key={titre} className="flex flex-col items-center">
            <span className="text-[11.5px] font-extrabold tracking-wider text-slate-500">{titre}</span>
            <Silhouette vue={vue} niveaux={niveaux} hauteur={hauteur} />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-1">
        {C.niveaux.map((c) => <span key={c} className="inline-block h-2.5 w-3.5 rounded-[3px]" style={{ background: c }} />)}
        <span className="ml-1 text-xs font-bold text-slate-500">{souplesse?.legende ?? "plus c'est foncé, plus ça a travaillé"}</span>
      </div>
      {!connu && (
        <div className="flex justify-center">
          <div className="inline-flex rounded-full bg-slate-100 p-[3px]">
            {(["M", "F"] as const).map((s) => (
              <button key={s} type="button" onClick={() => choisir(s)}
                className={`rounded-full px-3.5 py-1 text-[13px] font-extrabold ${sexe === s ? "bg-white text-slate-800 shadow-sm" : "text-slate-400"}`}>
                {s === "M" ? "Homme" : "Femme"}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
