"use client";
// Ajouter une séance à son propre planning (24/12/2026), comme le « + » de l'app.
import React, { useState } from "react";
import dayjs from "dayjs";
import { X } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";
import { INTENSITE, IconeSport, SPORT_COULEUR, SPORT_NOM, lireDuree } from "./commun";

const SPORTS = ["Run", "Vélo", "Natation", "Trail", "Renfo", "Muscu", "Mobilité", "Autre"];
const DUREES: [number, string][] = [[0.5, "30 min"], [0.75, "45 min"], [1, "1h"], [1.5, "1h30"], [2, "2h"], [3, "3h"]];

export default function NouvelleSeance({ athleteId, date, onFermer, onAjoutee, onAutre }: {
  athleteId: string; date: string; onFermer: () => void; onAjoutee: () => void; onAutre: () => void;
}) {
  const [sport, setSport] = useState("Run");
  const [titre, setTitre] = useState("");
  const [heures, setHeures] = useState<number | null>(1);
  const [autre, setAutre] = useState("");
  const [effort, setEffort] = useState<"basse" | "moyenne" | "haute">("basse");
  const [consignes, setConsignes] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [souci, setSouci] = useState("");

  async function ajouter(e: React.FormEvent) {
    e.preventDefault();
    if (!heures) { setSouci("Il manque la durée."); return; }
    setOccupe(true); setSouci("");
    const { error } = await supabase.from("sessions").insert({
      user_id: athleteId, date, sport, title: titre.trim(), planned_hour: heures, prescribed_hour: heures,
      intensity: effort, planned_inter: consignes.trim(), status: "planned",
    });
    setOccupe(false);
    if (error) { setSouci("Pas enregistré. Vérifie ta connexion et réessaie."); return; }
    onAjoutee();
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <form onSubmit={ajouter} className="relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-slate-800 first-letter:uppercase">{dayjs(date).format("dddd D MMMM")}</h3>
          <button type="button" aria-label="Fermer" onClick={onFermer} className="w-8 h-8 rounded-full bg-slate-100 grid place-items-center text-slate-600"><X size={15} weight="bold" /></button>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {SPORTS.map((s) => {
            const on = s === sport, c = SPORT_COULEUR[s] ?? "#64748b";
            return (
              <button key={s} type="button" onClick={() => setSport(s)} className="h-11 rounded-xl border text-[12px] font-extrabold flex items-center justify-center gap-1"
                style={on ? { borderColor: c, background: c + "14", color: c } : { borderColor: "#e2e8f0", color: "#475569" }}>
                <IconeSport sport={s} size={14} color={on ? c : "#64748b"} />{SPORT_NOM[s] ?? s}
              </button>
            );
          })}
        </div>
        <input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Nom de la séance" className="w-full rounded-lg border border-slate-200 p-2 bg-slate-50 font-bold" />
        <div className="flex flex-wrap gap-1.5">
          {DUREES.map(([h, t]) => (
            <button key={h} type="button" onClick={() => { setHeures(h); setAutre(""); }} className={`px-3 py-1.5 rounded-full text-[13px] font-extrabold ${heures === h && !autre ? "bg-slate-800 text-white" : "border border-slate-200 text-slate-700"}`}>{t}</button>
          ))}
          <input value={autre} onChange={(e) => { setAutre(e.target.value); setHeures(lireDuree(e.target.value) ?? null); }} placeholder="autre : 1h40" aria-label="Autre durée"
            className="w-28 px-3 py-1.5 rounded-full text-[13px] font-extrabold border border-dashed border-slate-300" />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(["basse", "moyenne", "haute"] as const).map((k) => {
            const t = INTENSITE[k];
            return <button key={k} type="button" onClick={() => setEffort(k)} className="py-2 rounded-xl text-[13px] font-extrabold" style={{ background: t.fond, color: t.couleur, border: effort === k ? `2px solid ${t.couleur}` : `1px solid ${t.bord}` }}>{t.nom}</button>;
          })}
        </div>
        <textarea value={consignes} onChange={(e) => setConsignes(e.target.value)} placeholder="Ce que tu vas faire (facultatif)" className="w-full rounded-lg border border-slate-200 p-2 min-h-[80px] bg-slate-50" />
        {souci && <p className="text-sm font-bold text-rose-600">{souci}</p>}
        <button disabled={occupe} className="w-full rounded-xl bg-slate-900 py-3 font-extrabold text-white hover:bg-slate-800 disabled:opacity-50">{occupe ? "J'ajoute…" : "Ajouter"}</button>
        <button type="button" onClick={onAutre} className="w-full text-sm font-bold text-slate-500 hover:text-slate-800">Plutôt un repos ou une course</button>
      </form>
    </div>
  );
}
