"use client";
// « Envoyer sur ma montre » (24/12/2026), comme l'app (SendWorkoutModal) : mêmes
// étapes, mêmes fonctions. L'athlète relit avant que quoi que ce soit ne parte.
import React, { useEffect, useRef, useState } from "react";
import { CheckCircle, CheckSquare, Mountains, RoadHorizon, Square, X } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";

const FONCTIONS = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1`;
type Etape = "traduction" | "parcours" | "meteo" | "relecture" | "connexion" | "envoye" | "souci";
type Question = { resume: string; enduranceSKm: number; fractionneSKm: number };
type Parcours = "plat" | "denivele" | null;

async function appeler(fn: string, corps: Record<string, unknown>) {
  const { data: { session } } = await supabase.auth.getSession();
  const r = await fetch(`${FONCTIONS}/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
    body: JSON.stringify(corps),
  });
  return r.json();
}

export default function EnvoyerMontre({ seance, onFermer }: {
  seance: { id: string; user_id: string; planned_inter?: string | null }; onFermer: (envoyee: boolean) => void;
}) {
  const [etape, setEtape] = useState<Etape>("traduction");
  const [parcours, setParcours] = useState<Parcours>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [endurance, setEndurance] = useState(true);
  const [fractionne, setFractionne] = useState(true);
  const [occupe, setOccupe] = useState(false);
  const [texte, setTexte] = useState("");
  const [hypotheses, setHypotheses] = useState<string[]>([]);
  const [souci, setSouci] = useState("");
  const [cle, setCle] = useState("");
  const parti = useRef(false);

  const rater = (m: string) => { setSouci(m); setEtape("souci"); };

  async function traduire(meteo: "demander" | { endurance: boolean; fractionne: boolean }, choix: Parcours) {
    setOccupe(true);
    if (meteo !== "demander") setEtape("traduction");
    try {
      const d = await appeler("generate-workout", { sessionId: seance.id, meteo, parcours: choix });
      if (d.error) throw new Error(d.error);
      if (d.choixParcours) { setParcours(d.choixParcours.suggere); setEtape("parcours"); return; }
      if (d.question) {
        setQuestion(d.question);
        setEndurance(Math.abs(d.question.enduranceSKm) >= 3);
        setFractionne(d.question.fractionneSKm >= 3);
        setEtape("meteo");
        return;
      }
      if (!d.workout?.trim()) { rater((d.hypotheses ?? []).join("\n") || "Les consignes ne décrivent pas une séance que la montre peut guider."); return; }
      setTexte(d.workout);
      setHypotheses(d.hypotheses ?? []);
      setEtape("relecture");
    } catch (e) { rater((e as Error).message || "La séance n'a pas pu être préparée."); }
    finally { setOccupe(false); }
  }
  useEffect(() => {
    if (parti.current) return;   // une seule traduction par ouverture
    parti.current = true;
    traduire("demander", null);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function envoyer() {
    setOccupe(true); setSouci("");
    try {
      const d = await appeler("push-to-intervals", { sessionId: seance.id });
      if (d.error === "intervals_non_connecte" || d.error === "intervals_cle_invalide") { setEtape("connexion"); return; }
      if (d.error) throw new Error(d.error);
      appeler("suunto-guides", { sessionId: seance.id }).catch(() => {});   // montre Suunto reliée : tout de suite aussi
      setEtape("envoye");
    } catch (e) { setSouci((e as Error).message || "L'envoi a échoué."); }
    finally { setOccupe(false); }
  }
  async function connecter() {
    setOccupe(true); setSouci("");
    try {
      const d = await appeler("connect-intervals", { athleteId: seance.user_id, apiKey: cle.trim() });
      if (d.error) { setSouci(d.error === "cle_invalide" ? "Cette clé n'est pas reconnue. Copie-la en entier." : d.error); return; }
      await envoyer();
    } catch (e) { setSouci((e as Error).message); }
    finally { setOccupe(false); }
  }

  const noir = "w-full h-12 rounded-xl bg-slate-900 text-white font-extrabold hover:bg-slate-800 disabled:opacity-40";
  const ligne = (on: boolean, set: (b: boolean) => void, titre: string, n: number) => Math.abs(n) >= 3 && (
    <button type="button" onClick={() => set(!on)} aria-pressed={on} className="w-full flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-left">
      {on ? <CheckSquare size={22} weight="fill" color="#2563eb" /> : <Square size={22} color="#94a3b8" />}
      <span><span className="block font-extrabold text-slate-800">{titre}</span><span className="text-sm text-slate-500">{n > 0 ? `+${n} s/km, plus lentes` : `${n} s/km, plus rapides`}</span></span>
    </button>
  );
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Envoyer sur ma montre">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div className="relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-slate-800">Envoyer sur ma montre</h3>
          <button type="button" aria-label="Fermer" onClick={() => onFermer(etape === "envoye")} className="w-8 h-8 rounded-full bg-slate-100 grid place-items-center text-slate-600"><X size={15} weight="bold" /></button>
        </div>
        {etape === "traduction" && <p className="py-8 text-center font-bold text-slate-600 animate-pulse">Je prépare la séance…</p>}
        {etape === "souci" && <p className="rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-900 whitespace-pre-line">{souci}</p>}
        {etape === "parcours" && (<>
          <p className="font-extrabold text-slate-800">Ton parcours ?</p>
          <div className="grid grid-cols-2 gap-2">
            {([["plat", "Plat", RoadHorizon], ["denivele", "Vallonné / montagne", Mountains]] as const).map(([v, nom, Icone]) => (
              <button key={v} type="button" aria-pressed={parcours === v} onClick={() => setParcours(v)} className={`rounded-xl border-2 p-4 flex flex-col items-center gap-1.5 text-sm font-extrabold ${parcours === v ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700"}`}><Icone size={24} weight="bold" />{nom}</button>
            ))}
          </div>
          <p className="text-sm text-slate-500">{parcours === "denivele" ? "En côte, ta montre te guidera au cœur." : "Ta montre te guidera à l'allure."}</p>
          <button type="button" className={noir} disabled={occupe || !parcours} onClick={() => traduire("demander", parcours)}>Continuer</button>
        </>)}
        {etape === "meteo" && question && (<>
          <p className="font-extrabold text-slate-800">On adapte tes allures ?</p>
          <p className="text-sm text-slate-500">{question.resume}</p>
          {ligne(endurance, setEndurance, "Endurance", question.enduranceSKm)}
          {ligne(fractionne, setFractionne, "Fractionné", question.fractionneSKm)}
          <button type="button" className={noir} disabled={occupe} onClick={() => traduire({ endurance, fractionne }, parcours)}>Continuer</button>
        </>)}
        {etape === "relecture" && (<>
          {hypotheses.length > 0 && (
            <ul className="rounded-xl border-l-4 border-blue-600 bg-slate-50 p-4 space-y-1 text-sm text-slate-700">{hypotheses.map((h, i) => <li key={i}>{h}</li>)}</ul>
          )}
          {!!seance.planned_inter?.trim() && <p className="text-sm leading-6 text-slate-600 whitespace-pre-line">{seance.planned_inter}</p>}
          <pre className="rounded-xl border border-slate-200 p-4 text-[13px] leading-5 text-slate-800 whitespace-pre-wrap">{texte}</pre>
          {souci && <p className="text-sm font-bold text-red-600">{souci}</p>}
          <button type="button" className={noir} disabled={occupe} onClick={envoyer}>{occupe ? "J'envoie…" : "Envoyer"}</button>
        </>)}
        {etape === "connexion" && (<>
          <p className="text-sm leading-6 text-slate-600">intervals.icu fait le pont vers ta montre. C&apos;est gratuit, et à faire une seule fois : dans tes <a href="https://intervals.icu/settings" target="_blank" rel="noreferrer" className="font-bold text-blue-600 underline">réglages intervals.icu</a>, « Developer Settings », copie ta clé et colle-la ici.</p>
          <input type="password" autoComplete="off" value={cle} onChange={(e) => setCle(e.target.value)} placeholder="Ta clé" aria-label="Clé intervals.icu" className="w-full rounded-xl border border-slate-200 p-3" />
          {souci && <p className="text-sm font-bold text-red-600">{souci}</p>}
          <button type="button" className={noir} disabled={occupe || !cle.trim()} onClick={connecter}>{occupe ? "Je connecte…" : "Connecter et envoyer"}</button>
        </>)}
        {etape === "envoye" && (
          <div className="py-4 flex flex-col items-center gap-3 text-center">
            <CheckCircle size={56} weight="fill" color="#22c55e" />
            <p className="font-extrabold text-slate-800">Séance envoyée</p>
            <button type="button" className={noir} onClick={() => onFermer(true)}>Fermer</button>
          </div>
        )}
      </div>
    </div>
  );
}
