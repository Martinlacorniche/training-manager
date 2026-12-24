"use client";
// Pendant web de App-Coach/components/accueil/BonhommeSport.tsx.
import React, { useEffect, useState } from "react";
import { type Allure, CYCLE, HAUT, LARGE, scene } from "./allures";
import Chapeau from "./Chapeau";
import { coiffeDeScene } from "./fetes";

// Trace le bonhomme de lib/allures.ts, ~30 images/s ; `actif` à false : il se fige (batterie).
const OPACITE = { pres: 1, loin: 0.45, sport: 1, decor: 0.25 };

export default function BonhommeSport({ allure, largeur, couleur, actif, corps = "#334155" }: { allure: Allure; largeur: number; couleur: string; actif: boolean; corps?: string }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!actif) return;
    const debut = Date.now();
    let derniere = 0, id = 0;
    const tic = (maintenant: number) => {
      id = requestAnimationFrame(tic);
      if (maintenant - derniere < 32) return;
      derniere = maintenant;
      setT(((Date.now() - debut) % CYCLE[allure]) / CYCLE[allure]);
    };
    id = requestAnimationFrame(tic);
    return () => cancelAnimationFrame(id);
  }, [allure, actif]);
  const formes = scene(allure, t);
  return (
    <svg width={largeur} height={(largeur * HAUT) / LARGE} viewBox={`0 0 ${LARGE} ${HAUT}`} style={{ overflow: "visible" }}>
      {formes.map((x, i) => {
        const c = x.ton === "sport" ? couleur : corps, o = OPACITE[x.ton];
        if (!("pts" in x)) return <circle key={i} cx={x.c[0]} cy={x.c[1]} r={x.r} fill={x.ep ? "none" : c} fillOpacity={o} stroke={x.ep ? c : "none"} strokeOpacity={o} strokeWidth={x.ep} />;
        const points = x.pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
        if (x.plein) return <polygon key={i} points={points} fill={c} fillOpacity={0.22} stroke={x.ep ? c : "none"} strokeWidth={x.ep} strokeLinejoin="round" />;
        return <polyline key={i} points={points} fill="none" stroke={c} strokeOpacity={o} strokeWidth={x.ep} strokeLinecap="round" strokeLinejoin="round" />;
      })}
      <Chapeau formes={(s) => coiffeDeScene(s, formes)} />
    </svg>
  );
}
