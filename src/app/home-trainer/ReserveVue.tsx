"use client";
// La réserve en images : une jauge et une phrase (comme l'app, components/ht/ReserveVue.tsx).
import { useMemo } from "react";
import { aplatir, type Bloc } from "./ht/seance";
import { troncons, type Profil } from "./ht/moteur";
import { cpCroyable, verdictSeance } from "./ht/reserve";

const COULEURS = { impossible: "#e11d48", dosee: "#059669", tranquille: "#0284c7" } as const;

export function JaugeReserve({ reste, couleur, texte }: { reste: number; couleur: string; texte: string }) {
  return (
    <div className="rounded-[14px] bg-white/90 px-3 py-2.5 space-y-2">
      <div className="text-[14px] font-extrabold text-slate-800">{texte}</div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: `${couleur}22` }}>
        <div className="h-2 rounded-full" style={{ width: `${Math.round(Math.max(0.02, Math.min(1, reste)) * 100)}%`, background: couleur }} />
      </div>
    </div>
  );
}

/** Avant de partir : trop dure, bien dosée, ou de la marge. Rien si la réserve n'est pas connue. */
export function VerdictReserve({ blocs, ftp, profil, adapte }: { blocs: Bloc[]; ftp: number; profil: Omit<Profil, "ftp">; adapte?: boolean }) {
  const { cp, wPrime, poids, baisseDepart } = profil;
  const cle = JSON.stringify(blocs);
  const v = useMemo(() => cp && wPrime && cpCroyable(cp, ftp)
    ? verdictSeance(troncons(aplatir(JSON.parse(cle)), ftp), { cp, w0: wPrime, kg: poids || 72, depart: 1 - Math.min(0.35, baisseDepart ?? 0) }) : null,
  [cle, ftp, cp, wPrime, poids, baisseDepart]);
  if (!v) return null;
  if (adapte && v.etat === "impossible") return <JaugeReserve reste={0.2} couleur={COULEURS.dosee} texte="Trop dure telle quelle : les efforts s'arrêteront avant le vide." />;
  return <JaugeReserve reste={v.mini} couleur={COULEURS[v.etat]} texte={v.texte} />;
}

/** « À ma réserve » : l'effort et la récup suivent la réserve au lieu du chrono. */
export function ChoixReserve({ actif, onChange }: { actif: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={actif} onClick={() => onChange(!actif)} className="w-full flex items-center gap-3 rounded-[18px] bg-white/80 border border-white px-4 py-2.5 text-left">
      <span className="flex-1">
        <span className="block text-[15px] font-extrabold text-slate-800">À ma réserve</span>
        <span className="block text-[13px] font-semibold text-slate-500">Les efforts durent selon ta forme du jour</span>
      </span>
      <span className={`relative w-[46px] h-[26px] rounded-full transition ${actif ? "bg-violet-600" : "bg-slate-300"}`}>
        <span className={`absolute top-[3px] w-5 h-5 rounded-full bg-white transition-all ${actif ? "left-[23px]" : "left-[3px]"}`} />
      </span>
    </button>
  );
}
