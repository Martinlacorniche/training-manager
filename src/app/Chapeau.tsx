"use client";
// Le bonnet ou le chapeau des fêtes du bonhomme (fetes.ts), à poser dans son dessin. Le reste de l'année, rien.
import { saisonDuJour, type FormeFete, type Saison } from "./fetes";

export default function Chapeau({ formes }: { formes: (s: Saison) => FormeFete[] }) {
  const saison = saisonDuJour();
  if (!saison) return null;
  return formes(saison).map((f, i) => (f.k === "c" ? <circle key={i} cx={f.a[0]} cy={f.a[1]} r={f.r} fill={f.c} />
    : <path key={i} d={f.d} fill={f.f ?? "none"} stroke={f.t ?? "none"} strokeWidth={f.e ?? 0} strokeLinecap="round" />));
}
