"use client";
// « Prévu et fait » (09/12/2026) : le dessin de la séance (mêmes couleurs que
// DessinSeance) et la vraie puissance par-dessus, sur le même axe du temps ; le
// cœur en plus clair, sur son échelle à droite. Pendant web de
// App-Coach/components/seance/Superposition.tsx. compact = le coup d'œil du
// panneau du planning coach. Rend null s'il n'y a rien à montrer.
import { useEffect, useMemo, useRef, useState } from "react";
import { superposer, geometrie, blocTenu } from "./superposition";
import type { Niveau } from "./dessin-seance";

const FOND: Record<Niveau, string> = { tranquille: "#a9c8f5", moyen: "#fdba74", vite: "#f99a24" };
const VIOLET = "#7c3aed", COEUR = "#ef4444", GRIS = "#94a3b8";
const TENU = { oui: "#15803d", dessous: "#b45309", dessus: "#2563eb" } as const;

export default function Superposition({ workoutText, ftp, t, watts, hr, compact = false, soi = true }: {
  workoutText?: string | null; ftp?: number | null;
  t?: number[] | null; watts?: number[] | null; hr?: number[] | null;
  compact?: boolean;
  soi?: boolean;          // l'athlète lui-même (« ta puissance ») ou son coach (« sa puissance »)
}) {
  const boite = useRef<HTMLDivElement>(null);
  const [largeur, setLargeur] = useState(0);
  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLargeur(el.clientWidth));
    ro.observe(el);
    setLargeur(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const s = useMemo(() => superposer({ workoutText, ftp, t, watts, hr }), [workoutText, ftp, t, watts, hr]);
  const G = compact ? 26 : 34, D = s?.cardio ? (compact ? 26 : 32) : 6, HT = compact ? 12 : 18, BAS = 18;
  const L = Math.max(120, largeur - G - D);
  const H = compact ? 110 : Math.round(Math.min(200, Math.max(115, L * 0.28)));   // plus large que haut, même au téléphone
  const g = useMemo(() => (s ? geometrie(s, L, H) : null), [s, L, H]);
  if (!s || (!s.blocs.length && !s.puissance)) return null;
  const etiquettes = !!s.puissance && s.unite === "W" && !s.formeSeule;
  const fs = compact ? 9.5 : 11;
  return (
    <div ref={boite} className="w-full">
      {largeur > 0 && g && (
        <svg width={G + L + D} height={HT + H + BAS} role="img" aria-label="La séance prévue et la puissance tenue">
          {g.yGrad.map((y) => (
            <g key={`y${y.texte}`}>
              <line x1={G} x2={G + L} y1={HT + y.y} y2={HT + y.y} stroke="#eef2f7" />
              <text x={G - 4} y={HT + y.y + 3.5} fontSize={fs} fill={GRIS} textAnchor="end">{y.texte}</text>
            </g>
          ))}
          <g transform={`translate(${G},${HT})`}>
            {g.blocs.map((b, i) => <polygon key={i} points={b.points} fill={FOND[b.niveau]} opacity={0.85} />)}
            {g.ftpY != null && (
              <>
                <line x1={0} x2={L} y1={g.ftpY} y2={g.ftpY} stroke="#64748b" strokeDasharray="4 4" />
                <text x={L - 2} y={g.ftpY - 3} fontSize={fs - 1} fill="#64748b" textAnchor="end" fontWeight={700}>FTP</text>
              </>
            )}
            {g.finPrevue != null && <line x1={g.finPrevue} x2={g.finPrevue} y1={0} y2={H} stroke={GRIS} strokeDasharray="2 3" />}
            {g.cardio && <path d={g.cardio} stroke={COEUR} strokeOpacity={0.45} strokeWidth={1.5} fill="none" />}
            {g.puissance && <path d={g.puissance} stroke={VIOLET} strokeWidth={compact ? 1.6 : 2} fill="none" strokeLinejoin="round" />}
            {etiquettes && g.efforts.map((e, i) => <text key={`b${i}`} x={e.cx} y={Math.max(-4, e.haut - 5)} fontSize={compact ? fs + 1 : 13} fontWeight={800} fill={TENU[e.etat]} stroke="#fff" strokeWidth={4} strokeLinejoin="round" paintOrder="stroke" textAnchor="middle">{e.fait}{compact && g.efforts.length > 4 ? "" : " W"}</text>)}
            {etiquettes && !g.efforts.length && g.blocs.map((b, i) => {
              const tenu = blocTenu(b);
              if (!tenu || b.niveau === "tranquille" || b.large < (compact ? 24 : 30)) return null;
              return <text key={`e${i}`} x={b.cx} y={Math.max(-4, b.haut - 5)} fontSize={fs + 0.5} fontWeight={800} fill={TENU[tenu]} textAnchor="middle">{b.fait}{compact ? "" : " W"}</text>;
            })}
          </g>
          {g.fcGrad.map((y) => (
            <text key={`f${y.texte}`} x={G + L + 4} y={HT + y.y + 3.5} fontSize={fs} fill="#f87171">{y.texte}</text>
          ))}
          <line x1={G} x2={G + L} y1={HT + H} y2={HT + H} stroke="#e2e8f0" strokeWidth={1.5} />
          {g.xGrad.map((x) => (
            <text key={`x${x.texte}`} x={G + x.x} y={HT + H + 13} fontSize={fs} fill={GRIS} textAnchor={x.x < 6 ? "start" : "middle"}>{x.texte}</text>
          ))}
        </svg>
      )}
      <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${compact ? "mt-1 text-[11.5px]" : "mt-2 text-[12.5px]"} font-bold text-slate-500`}>
        {s.blocs.length > 0 && <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-2.5 rounded-sm" style={{ background: "#f99a24", opacity: 0.85 }} />Prévu</span>}
        {s.puissance && <span className="flex items-center gap-1.5"><span className="inline-block w-3.5 h-[3px] rounded" style={{ background: VIOLET }} />{soi ? "Ta" : "Sa"} puissance{s.unite === "W" ? " (W)" : ""}</span>}
        {s.cardio && <span className="flex items-center gap-1.5"><span className="inline-block w-3.5 h-[3px] rounded" style={{ background: "#f87171" }} />{soi ? "Ton" : "Son"} cœur (bpm)</span>}
      </div>
      {!compact && etiquettes && s.blocs.some((b) => b.niveau !== "tranquille" && b.fait != null) && (
        <p className="mt-1.5 text-xs font-semibold text-slate-400">Au-dessus de chaque effort : les watts moyens tenus. En vert, pile ce qui était prévu ; en orange, en dessous ; en bleu, au-dessus.</p>
      )}
      {s.formeSeule && <p className="mt-1.5 text-xs font-semibold text-slate-400">Sans FTP, le dessin montre juste la forme de la séance.</p>}
    </div>
  );
}
