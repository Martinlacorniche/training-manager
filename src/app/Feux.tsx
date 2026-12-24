"use client";
// Les feux d'artifice du Nouvel An (pendant web de App-Coach/components/accueil/Feux.tsx).
import { BRANCHES, CYCLE_FEU, FEUX } from "./fetes";

export default function Feux({ taille = 1 }: { taille?: number }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 block overflow-hidden rounded-[26px]">
      <style>{`@keyframes feu{0%{opacity:0;transform:translate(-50%,-50%) scale(.1)}12%{opacity:1}60%{opacity:.9;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.12)}}@media (prefers-reduced-motion:reduce){.feu{animation:none!important}}`}</style>
      {FEUX.map((f, i) => (
        <svg key={i} className="feu absolute" viewBox="0 0 100 100" width={f.r * 2 * taille} height={f.r * 2 * taille} style={{ left: `${f.x}%`, top: `${f.y}%`, transform: "translate(-50%,-50%)", animation: `feu ${CYCLE_FEU}ms ease-out ${f.d * CYCLE_FEU}ms infinite backwards` }}>
          {BRANCHES.map((b, j) => <g key={j}><line x1={b.a[0]} y1={b.a[1]} x2={b.b[0]} y2={b.b[1]} stroke={f.c} strokeWidth={3.5} strokeLinecap="round" /><circle cx={b.bout[0]} cy={b.bout[1]} r={2.8} fill={f.c} /></g>)}
        </svg>
      ))}
    </span>
  );
}
