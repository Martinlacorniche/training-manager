"use client";
// Pendant web de App-Coach/components/Mouvement.tsx : la silhouette animée d'un exercice.
import React, { useEffect, useRef, useState } from "react";
import Chapeau from "./Chapeau";
import { coiffe, repereTete } from "./fetes";
import { type Mouvement as Mvt, type Pose, type Pt } from "./mouvements";

// La silhouette animée d'un mouvement (lib/mouvements.ts) : elle passe d'une
// position à l'autre en douceur, en boucle. Blanche sur les écrans colorés
// (chrono), sombre sur fond clair (bibliothèque).

const lisse = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const entre = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function melange(a: Pose, b: Pose, t: number): Pose {
  const o: any = {};
  for (const k of Object.keys(a)) o[k] = entre((a as any)[k], (b as any)[k], t);
  return o;
}

// `actif` à false : la silhouette reste figée (liste : seules celles à l'écran bougent).
// ~30 images/s : largement assez fluide pour un bonhomme en traits, deux fois moins de calcul.
// `fond` : la couleur derrière (pour les yeux, percés dans la tête).
export default function Mouvement({ m, largeur = 220, couleur = "#fff", accent = "#fde047", actif = true, fond = "rgba(0,0,0,0.35)" }: { m: Mvt; largeur?: number; couleur?: string; accent?: string; actif?: boolean; fond?: string }) {
  const [pose, setPose] = useState<Pose>(m.poses[m.sequence[0][0]]);
  const debut = useRef(Date.now());
  useEffect(() => {
    if (!actif) { setPose(m.poses[m.sequence[0][0]]); return; }
    debut.current = Date.now();
    let derniere = 0;
    // La durée d'un cycle, et où en est chaque étape.
    const etapes = m.sequence.map(([i, arrivee, maintien]) => ({ i, arrivee, maintien }));
    const cycle = etapes.reduce((t, e) => t + e.arrivee + e.maintien, 0) || 1;
    let id: number;
    const tic = (maintenant: number) => {
      id = requestAnimationFrame(tic);
      if (maintenant - derniere < 32) return;
      derniere = maintenant;
      let t = (Date.now() - debut.current) % cycle, prec = etapes[etapes.length - 1].i;
      for (const e of etapes) {
        if (t < e.arrivee) { setPose(melange(m.poses[prec], m.poses[e.i], lisse(t / e.arrivee))); break; }
        t -= e.arrivee;
        if (t < e.maintien) { setPose(m.poses[e.i]); break; }
        t -= e.maintien; prec = e.i;
      }
    };
    id = requestAnimationFrame(tic);
    return () => cancelAnimationFrame(id);
  }, [m.id, actif]);

  const loin = { stroke: couleur, strokeOpacity: m.face ? 1 : 0.45, strokeWidth: m.face ? 7 : 6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  const pres = { stroke: couleur, strokeWidth: 7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  const pts = (...p: Pt[]) => p.map(([x, y]) => `${x},${y}`).join(" ");
  const trait = (membre: string, base: any) => (m.travail === membre ? { ...base, stroke: accent, strokeOpacity: 1 } : base);
  const p = pose;
  // La charge suit la main : un disque (haltère ou barre vus par le bout), une
  // kettlebell pendue sous la main dans l'axe de l'avant-bras.
  const sousMain = (coude: Pt, main: Pt, d: number): Pt => {
    const dx = main[0] - coude[0], dy = main[1] - coude[1], n = Math.hypot(dx, dy) || 1;
    return [main[0] + (dx / n) * d, main[1] + (dy / n) * d];
  };
  const kb = sousMain(p.coudeD, p.mainD, 7);
  // Vu de face, il nous regarde : deux yeux, alignés en travers du cou (allongé
  // sur le côté, ils sont l'un au-dessus de l'autre).
  const yeux: Pt[] = [];
  if (m.face && m.regard !== false) {
    const ux0 = p.tete[0] - p.epaule[0], uy0 = p.tete[1] - p.epaule[1], n = Math.hypot(ux0, uy0) || 1;
    const ux = ux0 / n, uy = uy0 / n, cx = p.tete[0] + ux * 1.5, cy = p.tete[1] + uy * 1.5;
    yeux.push([cx - uy * 3.3, cy + ux * 3.3], [cx + uy * 3.3, cy - ux * 3.3]);
  }
  return (
    <svg width={largeur} height={largeur * 0.6} viewBox="0 0 200 120" style={{ overflow: "visible" }}>
      <line x1={6} y1={111} x2={194} y2={111} stroke={couleur} strokeOpacity={0.25} strokeWidth={2} />
      {m.decor?.map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={couleur} strokeOpacity={0.35} strokeWidth={4} strokeLinecap="round" />)}
      {m.charge === "elastique" && m.ancre && <polyline points={m.attache === "cheville" ? pts(p.chevilleD, m.ancre) : pts(p.mainD, m.ancre, p.mainG)} stroke={accent} strokeOpacity={0.8} strokeWidth={2} fill="none" />}
      {/* Côté éloigné (gauche) */}
      <polyline points={pts(p.epaule, p.coudeG, p.mainG)} {...trait("brasG", loin)} />
      <polyline points={pts(p.hanche, p.genouG, p.chevilleG, p.piedG)} {...trait("jambeG", loin)} />
      {/* Tronc et tête */}
      <line x1={p.epaule[0]} y1={p.epaule[1]} x2={p.hanche[0]} y2={p.hanche[1]} stroke={couleur} strokeWidth={m.cote ? 17 : 9} strokeLinecap="round" />
      <circle cx={p.tete[0]} cy={p.tete[1]} r={9} fill={couleur} />
      {yeux.map(([x, y], i) => <circle key={`y${i}`} cx={x} cy={y} r={1.7} fill={fond} />)}
      <Chapeau formes={(s) => coiffe(s, repereTete(p.tete, p.epaule, m.face || p.piedD[0] >= p.chevilleD[0] ? 1 : -1), 9)} />
      {/* Un bébé dans les bras (05/10) : un cocon emmailloté posé d'une main à
          l'autre, la tête au bout avec un bonnet, les yeux fermés et un sourire. */}
      {m.charge === "bebe" && (() => {
        const cx = (p.mainD[0] + p.mainG[0]) / 2, cy = (p.mainD[1] + p.mainG[1]) / 2 - 4;
        const ang = (Math.atan2(p.mainG[1] - p.mainD[1], p.mainG[0] - p.mainD[0]) * 180) / Math.PI;
        return (
          <g transform={`rotate(${ang} ${cx} ${cy})`}>
            <ellipse cx={cx - 3} cy={cy} rx={15} ry={8} fill="#fef3c7" stroke="#f59e0b" strokeWidth={1.2} />
            <path d={`M ${cx - 12} ${cy - 3} Q ${cx - 4} ${cy + 3} ${cx + 4} ${cy - 4}`} stroke="#f59e0b" strokeWidth={1} fill="none" />
            <circle cx={cx + 15} cy={cy - 1} r={7.5} fill="#ffe1cc" stroke="#f4a582" strokeWidth={0.8} />
            <path d={`M ${cx + 9} ${cy - 4} Q ${cx + 15} ${cy - 13} ${cx + 22} ${cy - 3} Z`} fill="#bae6fd" />
            <path d={`M ${cx + 12.5} ${cy - 0.5} q 1.3 1.2 2.6 0 M ${cx + 16.5} ${cy - 0.5} q 1.3 1.2 2.6 0`} stroke="#7c2d12" strokeWidth={0.8} fill="none" strokeLinecap="round" />
            <path d={`M ${cx + 14} ${cy + 2.5} q 1.8 1.6 3.6 0`} stroke="#be123c" strokeWidth={0.8} fill="none" strokeLinecap="round" />
          </g>
        );
      })()}
      {/* Côté proche (droit) */}
      <polyline points={pts(p.epaule, p.coudeD, p.mainD)} {...trait("brasD", pres)} />
      <polyline points={pts(p.hanche, p.genouD, p.chevilleD, p.piedD)} {...trait("jambeD", pres)} />
      {/* La charge, par-dessus les mains */}
      {m.charge === "halteres" && <circle cx={p.mainG[0]} cy={p.mainG[1]} r={6} fill={couleur} fillOpacity={m.face ? 1 : 0.45} />}
      {(m.charge === "halteres" || m.charge === "haltere") && <circle cx={p.mainD[0]} cy={p.mainD[1]} r={6} fill={couleur} />}
      {m.charge === "barre" && <circle cx={p.mainD[0]} cy={p.mainD[1]} r={11} fill="none" stroke={couleur} strokeWidth={5} />}
      {m.charge === "kettlebell" && <circle cx={kb[0]} cy={kb[1]} r={7} fill={couleur} />}
    </svg>
  );
}
