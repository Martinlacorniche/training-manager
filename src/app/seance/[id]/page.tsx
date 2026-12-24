"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import dayjs from "dayjs";
import "dayjs/locale/fr";
import { ArrowLeft } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";
import DemandeVsFait from "../../DemandeVsFait";
import { AnalyseCourbes, AnalyseHaut, useCourbes, useReperes } from "../../AnalyseSeance";
import { lectureDeSeance, type SessionType } from "../../sessionReading";
import { ResultatTest } from "../../Tests";
import SuiviSeance from "../../SuiviSeance";
import ResultatTestPage, { useResultatPage } from "../../ResultatTestPage";
import { SPORT_NOM } from "../../commun";
import { ROSE, superposerAdaptees } from "../../grossesse";
import DessinSeance, { useFtp } from "../../DessinSeance";
import { lireDessin } from "../../dessin-seance";
import { BilanSalle } from "../../ForceSalle";
import BilanChrono from "../../BilanChrono";
import CarteMuscles, { musclesDuChrono } from "../../CarteMuscles";
import CarteSouplesse from "../../CarteSouplesse";
import { lectureHtCapteur, lireHtCapteur } from "../../ht-capteur";

dayjs.locale("fr");

// L'analyse d'une séance sur le site, pour l'athlète et pour son coach : la
// RLS décide qui la voit. Pendant de l'écran d'analyse de l'app
// (App-Coach, app/session/[id].tsx).
function Seance() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [s, setS] = useState<any | null>(null);
  const [coachView, setCoachView] = useState(false);
  const [introuvable, setIntrouvable] = useState(false);
  // Un test mesuré (rampe, calibrage) : sa page de résultat remplace l'analyse, qui reste sous « Pour les curieux ».
  const pageTest = useResultatPage(s?.id, s?.test, s?.status === "valide");
  const [curieux, setCurieux] = useState(false);
  const ftpDessin = useFtp(s?.user_id, s?.sport);
  // Les courbes (Strava, montre ou home-trainer) : c'est elles qui disent si la sortie est là,
  // pas strava_activity_id (une sortie du home-trainer n'en a pas, 09/12/2026).
  const courbes = useCourbes(s?.id);
  // Salle et chrono de l'app : leur bilan passe en premier.
  const appSeule = s?.sport !== "Mobilité" && (!!s?.salle || !!s?.chrono?.etapes?.length);
  const faite = !!s && (s.status === "valide" || !!courbes || !!s.strava_activity_id);
  const reperes = useReperes(s?.user_id);
  const typeLu = faite && courbes !== undefined && reperes.pret ? lectureDeSeance(s, courbes, reperes.vma, reperes.ftp).type : null;
  // t = null → on efface la correction et on repasse en déduction automatique (comme l'app).
  const choisirType = async (t: SessionType | null) => {
    setS((p: any) => (p ? { ...p, session_type: t } : p));
    await supabase.from("sessions").update({ session_type: t }).eq("id", s.id);
  };

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push("/login"); return; }
      const { data } = await supabase.from("sessions").select("*").eq("id", id).maybeSingle();
      if (!data) { setIntrouvable(true); return; }
      // Grossesse (15/10/2026) : SA version, chez elle seulement (jamais en vue coach).
      const mine = data.user_id === session.user.id;
      setS(mine ? (await superposerAdaptees([data]).catch(() => [data]))[0] : data);
      setCoachView(!mine);
    })();
  }, [id]);

  return (
    <div className="space-y-4 max-w-[1500px]">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800">
          <ArrowLeft size={16} /> Retour
        </button>
        {introuvable && <p className="text-slate-500">Séance introuvable, ou tu n&apos;y as pas accès.</p>}
        {s && pageTest && <ResultatTestPage r={pageTest} soi={!coachView} ouvert={curieux} onToggle={() => setCurieux((x) => !x)} />}
        {s && (!pageTest || curieux) && (
          <>
            <header>
              <p className="text-sm font-bold text-slate-500 first-letter:uppercase">{dayjs(s.date).format("dddd D MMMM YYYY")} · {SPORT_NOM[s.sport] ?? s.sport}</p>
              <h1 className="text-[28px] font-extrabold text-slate-800">{s.title || "Séance"}</h1>
            </header>
            {/* Grand écran : l'analyse à gauche (8/12), ce qu'il en a dit et les consignes à droite (4/12). */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-8 space-y-4 min-w-0">
              {faite && !appSeule && <AnalyseHaut sess={s} s={courbes} coach={coachView} onType={choisirType} />}
              {/* Home-trainer contre capteur de puissance (17/12/2026), écrit par l'app à la fin de la sortie. */}
              {s.sport === "Vélo" && lireHtCapteur(s.ht_capteur) && (() => {
                const c = lireHtCapteur(s.ht_capteur)!;
                return (
                  <section className="bg-white rounded-2xl border border-slate-200 p-4">
                    <h3 className="font-bold text-slate-800 mb-1">Home-trainer et capteur</h3>
                    <p className="text-sm text-slate-500 font-semibold">Capteur <span className="text-slate-800 font-extrabold">{c.capteur} W</span> · Home-trainer <span className="text-slate-800 font-extrabold">{c.ht} W</span></p>
                    <p className="text-sm text-slate-500 font-semibold mt-1">{lectureHtCapteur(c, coachView).phrase}</p>
                  </section>
                );
              })()}
              {s.salle && <BilanSalle salle={s.salle} coach={coachView} userId={s.user_id} date={s.date} plan={s.planned_inter} titre={s.title} rpe={s.rpe} />}
              {/* Renfo faite : les muscles travaillés, d'après les étapes de travail du chrono (09/12/2026).
                  Chrono enregistré dans l'app (14/12/2026) : les exercices vraiment faits, et le cœur de la ceinture. */}
              {s.sport === "Mobilité" && s.status === "valide" ? (
                <CarteSouplesse userId={s.user_id} date={s.date} />
              ) : Array.isArray(s.chrono?.etapes) && s.chrono.etapes.length ? (
                <BilanChrono chrono={s.chrono} sequence={s.timer_sequence} userId={s.user_id} rpe={s.rpe} />
              ) : s.sport === "Renfo" && s.status === "valide" && Array.isArray(s.timer_sequence) && <CarteMuscles score={musclesDuChrono(s.timer_sequence)} userId={s.user_id} />}
              {faite && appSeule && <AnalyseHaut sess={s} s={courbes} coach={coachView} />}
              {courbes !== undefined && <SuiviSeance sessionId={s.id} sport={s.sport} rpe={s.rpe ?? null} typeLu={typeLu} date={s.date ?? null} coach={coachView} dejaLa={!!courbes || !!s.salle || !!s.chrono} />}
              <AnalyseCourbes sess={s} s={courbes} />
            </div>
            <div className="xl:col-span-4 space-y-4 min-w-0 xl:sticky xl:top-6">
            {s.test && <ResultatTest sessionId={s.id} protocole={s.test} texte={s.planned_inter} faite={s.status === "valide"} />}
            {s.planned_inter && !(s.test && s.status !== "valide") && (
              <section className="bg-white rounded-2xl border border-slate-200 p-4">
                <h3 className="font-bold mb-1" style={{ color: s.adaptee ? ROSE : "#1e293b" }}>{s.adaptee ? "Ta version" : "Consignes"}</h3>
                {!coachView && s.status !== "valide" && !s.adaptee && lireDessin(s.workout_text).length >= 2
                  ? <DessinSeance texte={s.planned_inter} workoutText={s.workout_text} ftp={ftpDessin} />
                  : <p className="text-sm text-slate-600 whitespace-pre-line">{s.planned_inter}</p>}
              </section>
            )}
            {/* L'analyse de gauche juge déjà la séance : ce bloc ne parle que sans elle (24/12/2026). */}
            {((faite && appSeule) || s.athlete_comment) && <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              {faite && appSeule && <DemandeVsFait data={s} coachView={coachView} />}
              {s.athlete_comment && <p className="text-sm text-slate-600 italic [overflow-wrap:anywhere]">« {s.athlete_comment} »</p>}
            </section>}
            </div>
            </div>
          </>
        )}
    </div>
  );
}

export default function Page() {
  return <Seance />;
}
