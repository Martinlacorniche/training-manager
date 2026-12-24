"use client";
// La neige de décembre sur la carte du jour (pendant web de App-Coach/components/accueil/Neige.tsx).
import { useSyncExternalStore } from "react";
import Feux from "./Feux";
import { CHUTE, FLOCONS, saisonDuJour } from "./fetes";

const rien = () => () => {};
export default function Neige() {
  // La date du visiteur, pas celle de la construction du site.
  const saison = useSyncExternalStore(rien, () => saisonDuJour(), () => null);
  if (saison === "nouvelan") return <Feux />;
  if (!saison) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 block overflow-hidden rounded-[26px]">
      <style>{`@keyframes neige{to{transform:translateY(50%)}}@media (prefers-reduced-motion:reduce){.neige{animation:none!important}}`}</style>
      <span className="neige absolute inset-x-0 bottom-0 block h-[200%]" style={{ animation: `neige ${CHUTE}ms linear infinite` }}>
        {[0, 1].flatMap((n) => FLOCONS.map((f, i) => (
          <span key={`${n}-${i}`} className="absolute rounded-full bg-white" style={{ left: `${f.x}%`, top: `${n * 50 + f.y / 2}%`, width: f.r * 2, height: f.r * 2 }} />
        )))}
      </span>
    </span>
  );
}
