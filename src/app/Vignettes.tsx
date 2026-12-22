"use client";
// Le tableau de bord d'une séance prévue : type, durée, effort, où la faire (comme la fiche de l'app).
import { Barbell, Bicycle, ChartBar, Clock, Gauge, Timer, Watch } from "@phosphor-icons/react";
import { vignettesDe, type SeancePrevue, type Vignette } from "./vignettes-seance";

const ICONE = { type: ChartBar, duree: Clock, effort: Gauge, montre: Watch, chrono: Timer, salle: Barbell, ht: Bicycle } satisfies Record<Vignette["cle"], unknown>;

export default function Vignettes({ seance }: { seance: SeancePrevue }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {vignettesDe(seance).map((v) => {
        const I = ICONE[v.cle];
        return (
          <div key={v.cle} className="min-w-0 rounded-2xl px-3.5 py-3" style={{ background: `${v.couleur}1a` }}>
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: v.couleur }}><I size={16} weight="bold" color="#fff" /></span>
              <span className="truncate text-[13px] font-bold text-slate-600">{v.titre}</span>
            </div>
            <div className="mt-1.5 truncate text-xl font-black text-slate-900">{v.valeur}</div>
          </div>
        );
      })}
    </div>
  );
}
