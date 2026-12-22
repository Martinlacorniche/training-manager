"use client";
// Le bilan d'une séance chrono (renfo, gainage), pendant de components/BilanChrono.tsx de
// l'app ; refait le 22/12/2026 comme la salle : la réponse, une case par exercice (geste,
// temps tenu, un point par passage), les vignettes, le cœur, les muscles.
import { Clock, Heartbeat, Smiley, Timer } from "@phosphor-icons/react";
import { bilanChrono, resumeChrono, reunirCotes, tempsTenu, tenuMilieu, type LigneChrono } from "./chrono-bilan";
import CarteMuscles, { musclesDuChrono } from "./CarteMuscles";
import CoeurSeance from "./CoeurSeance";
import Mouvement from "./Mouvement";
import { mouvementPour } from "./mouvements";
import { Vignettes4, type Carre } from "./AnalyseSeance";

const ORANGE = "#d97706";
const joli = (label: string) => { const t = label.toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };

function Case({ l, seule }: { l: LigneChrono & { cotes: boolean }; seule: boolean }) {
  const fait = l.tenus.length > 0, m = mouvementPour(l.label, null, "work");
  return (
    <div className={`flex min-w-0 flex-col items-center rounded-2xl bg-white/70 px-2 py-3 text-center ${fait ? "" : "opacity-60"} ${seule ? "max-sm:col-span-2" : ""}`}>
      <div className="flex h-[68px] items-center justify-center">{m && <Mouvement m={m} largeur={104} couleur={fait ? "#334155" : "#94a3b8"} accent={ORANGE} fond="#fff" actif={false} />}</div>
      <div className="line-clamp-2 min-h-[2.2em] text-[12.5px] font-bold leading-tight text-slate-600">{joli(l.label)}{l.cotes ? ", chaque côté" : ""}</div>
      <div className="text-xl font-extrabold text-slate-900">{fait ? tempsTenu(tenuMilieu(l)) : "–"}</div>
      <div className="mt-1.5 flex flex-wrap justify-center gap-1">
        {Array.from({ length: Math.max(l.prevues, l.tenus.length) }, (_, i) => <span key={i} className="h-2.5 w-2.5 rounded-full" style={i < l.tenus.length ? { background: ORANGE } : { border: "2px solid #cbd5e1" }} />)}
      </div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function BilanChrono({ chrono, sequence, userId, rpe }: { chrono: any; sequence: any; userId?: string | null; coach?: boolean; rpe?: number | null }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const etapes: any[] = Array.isArray(chrono?.etapes) ? chrono.etapes : [];
  if (!etapes.length) return null;
  const b = bilanChrono(sequence, etapes), r = resumeChrono(b, chrono);
  const lignes = reunirCotes(b.lignes);
  const score = musclesDuChrono(etapes.map((e) => ({ type: "work", label: e.label, cue: e.cue ?? null })));
  const vignettes = ([
    r.minutes ? { I: Clock, couleur: "#2563eb", titre: "Durée", valeur: `${r.minutes} min`, mini: { part: 1 } } : null,
    rpe != null ? { I: Smiley, couleur: "#f59e0b", titre: "Ressenti", valeur: `${rpe}/10`, mini: { crans: Number(rpe) } } : null,
    { I: Timer, couleur: "#7c3aed", titre: "Effort", valeur: tempsTenu(r.effortS), mini: { barres: r.tenus } },
    r.fcMoy ? { I: Heartbeat, couleur: "#ef4444", titre: "Cœur", valeur: `${r.fcMoy}`, mini: { serie: r.fc } } : null,
  ] as (Carre | null)[]).filter((x): x is Carre => !!x);
  return (
    <>
      <section className="space-y-3 rounded-[26px] p-4 sm:p-5" style={{ background: "linear-gradient(135deg, #f59e0b2e, #f59e0b12)" }}>
        <h2 className="text-[25px] font-extrabold leading-tight text-slate-900">{r.titre}</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{lignes.map((l, i) => <Case key={l.label} l={l} seule={i === lignes.length - 1 && i % 2 === 0} />)}</div>
      </section>
      <Vignettes4 v={vignettes} />
      {Array.isArray(chrono.fc) && <CoeurSeance piste={chrono.fc} debut={chrono.debut} marques={etapes.map((e) => ({ debut: e.debut, fin: e.fin }))} userId={userId} />}
      <CarteMuscles score={score} userId={userId} />
    </>
  );
}
