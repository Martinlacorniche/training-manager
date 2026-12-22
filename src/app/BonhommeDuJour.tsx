"use client";
// Le bonhomme de la carte du jour (pendant web de App-Coach/components/accueil/SceneDuJour.tsx) :
// il fait les exercices de la séance l'un après l'autre, ou son sport. Chargé à part : les dessins pèsent.
import { useEffect, useMemo, useState } from "react";
import Mouvement from "./Mouvement";
import BonhommeSport from "./BonhommeSport";
import { mouvementsDuJour } from "./scene-du-jour";
import { allurePour } from "./allures";
import { IconeSport } from "./commun";

type Seance = { sport?: string | null; title?: string | null; timer_sequence?: unknown; planned_inter?: string | null };

export default function BonhommeDuJour({ seance, largeur, couleur, bouge }: { seance: Seance; largeur: number; couleur: string; bouge: boolean }) {
  const mvts = useMemo(() => mouvementsDuJour(seance), [seance]);
  const [i, setI] = useState(0);
  // Qui préfère moins d'animations (réglage de l'ordinateur) : il reste immobile.
  const [calme] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const actif = bouge && !calme;
  useEffect(() => {
    if (!actif || mvts.length < 2) return;
    const t = setInterval(() => setI((x) => x + 1), 6000);
    return () => clearInterval(t);
  }, [actif, mvts.length]);
  const allure = allurePour(seance);
  if (allure) return <BonhommeSport allure={allure} largeur={largeur} couleur={couleur} actif={actif} />;
  if (!mvts.length) return <IconeSport sport={seance.sport} size={largeur * 0.5} color={couleur} />;
  return <Mouvement m={mvts[i % mvts.length]} largeur={largeur} couleur="#334155" accent={couleur} fond="#fff" actif={actif} />;
}
