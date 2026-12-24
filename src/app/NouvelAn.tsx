"use client";
// Du 31 décembre au 3 janvier : la carte « Ton année » et son film (pendant web de App-Coach/app/annee.tsx).
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Play, X } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";
import type { Allure } from "./allures";
import BonhommeSport from "./BonhommeSport";
import { anneeDuFilm, saisonDuJour } from "./fetes";
import Feux from "./Feux";
import Mouvement from "./Mouvement";
import { MOUVEMENTS } from "./mouvements";
import { DUREE_ETAPE, filmAnnee, heures, MOIS, volumeAnnee, type Groupe, type Ligne } from "./volume-annee";

const COULEUR: Record<Groupe, string> = { Run: "#60a5fa", Trail: "#4ade80", "Vélo": "#a78bfa", Natation: "#22d3ee", Renfo: "#fbbf24", "Mobilité": "#2dd4bf", Autre: "#cbd5e1" };
const ALLURE: Partial<Record<Groupe, Allure>> = { Run: "course", Trail: "trail", "Vélo": "velo", Natation: "natation", Autre: "marche" };
const NUIT = "linear-gradient(#0b1437, #1e2a5e)";
const mouvement = (id: string) => MOUVEMENTS.find((m) => m.id === id) ?? MOUVEMENTS[0];
const rien = () => () => {};

export default function NouvelAn({ userId }: { userId: string }) {
  const cest = useSyncExternalStore(rien, () => saisonDuJour() === "nouvelan", () => false);
  const [ouvert, setOuvert] = useState(false);
  if (!cest) return null;
  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} className="relative mb-4 flex h-24 w-full items-center gap-3 rounded-[26px] px-5 text-left lg:max-w-[460px]" style={{ background: NUIT }}>
        <Feux taille={0.8} />
        <span className="relative flex-1 text-2xl font-extrabold text-white">Ton année {anneeDuFilm()}</span>
        <span className="relative grid h-12 w-12 place-items-center rounded-full bg-white text-[#0b1437]"><Play size={24} weight="fill" /></span>
      </button>
      {ouvert && <Film userId={userId} fermer={() => setOuvert(false)} />}
    </>
  );
}

function Film({ userId, fermer }: { userId: string; fermer: () => void }) {
  const [annee] = useState(() => anneeDuFilm());
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const [rate, setRate] = useState(false);
  const [essai, setEssai] = useState(0);
  const [ms, setMs] = useState(0);
  const [tour, setTour] = useState(0);
  useEffect(() => {
    let vivant = true;
    supabase.from("sessions").select("date, planned_hour, sport").eq("user_id", userId).eq("status", "valide")
      .gte("date", `${annee}-01-01`).lte("date", `${annee}-12-31`)
      .then(({ data, error }) => { if (!vivant) return; if (error) setRate(true); else setLignes((data ?? []) as Ligne[]); });
    return () => { vivant = false; };
  }, [userId, annee, essai]);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [fermer]);

  const { mois, total } = useMemo(() => volumeAnnee(lignes ?? [], annee), [lignes, annee]);
  const etapes = useMemo(() => filmAnnee(mois), [mois]);
  const duree = etapes.length * DUREE_ETAPE;
  useEffect(() => {
    if (!lignes) return;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches, debut = Date.now() - (calme ? duree : 0);
    let derniere = 0;
    const tic = (la: number) => {
      const t = Date.now() - debut;
      if (la - derniere >= 32 || t >= duree) { derniere = la; setMs(Math.min(t, duree)); }
      if (t < duree) id = requestAnimationFrame(tic);
    };
    let id = requestAnimationFrame(tic);
    return () => cancelAnimationFrame(id);
  }, [lignes, duree, tour]);

  const fin = !!lignes && ms >= duree, e = etapes[Math.min(etapes.length - 1, Math.floor(ms / DUREE_ETAPE))];
  const part = fin ? 1 : Math.min(1, ((ms % DUREE_ETAPE) / DUREE_ETAPE) * 1.4);
  const max = Math.max(1, ...mois.map((m) => m.total));
  const compte = !e ? 0 : fin ? total : e.avant + (e.cumul - e.avant) * part;
  return (
    <div role="dialog" aria-modal="true" aria-label={`Ton année ${annee}`} className="fixed inset-0 z-[80] flex flex-col items-center px-6 pb-6 pt-4 text-white" style={{ background: NUIT }}>
      {fin && <Feux taille={2} />}
      <button type="button" autoFocus aria-label="Fermer" onClick={fermer} className="relative grid h-11 w-11 place-items-center self-end rounded-full bg-white/15 hover:bg-white/25"><X size={22} weight="bold" /></button>
      {rate || !lignes ? (
        <div className="grid flex-1 place-content-center gap-4 text-center text-lg font-bold">
          {!rate ? "Chargement…" : <>Pas de réseau pour le moment.<button type="button" onClick={() => { setRate(false); setEssai(essai + 1); }} className="rounded-2xl bg-white px-6 py-3 font-extrabold text-[#0b1437]">Réessayer</button></>}
        </div>
      ) : (<>
        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-4 text-center">
          <p className="text-3xl font-extrabold">{fin || !e ? "Bonne année !" : MOIS[e.mois]}</p>
          <div className="grid h-[230px] place-items-center">
            {fin || !e ? <Mouvement m={mouvement("squat-saute")} largeur={300} couleur="#f8fafc" accent="#facc15" fond="#0b1437" />
              : ALLURE[e.g] ? <BonhommeSport allure={ALLURE[e.g]!} largeur={300} couleur={COULEUR[e.g]} corps="#f8fafc" actif />
              : <Mouvement m={mouvement(e.g === "Renfo" ? "squat-saute" : "posture-enfant")} largeur={300} couleur="#f8fafc" accent={COULEUR[e.g]} fond="#0b1437" />}
          </div>
          {total > 0 && <p className="text-6xl font-extrabold tabular-nums">{heures(compte)}</p>}
          {total > 0 && <p className={`text-lg font-bold ${fin ? "opacity-85" : "opacity-0"}`}>de sport en {annee}</p>}
        </div>
        <div aria-hidden className="relative flex h-[84px] w-full max-w-md items-end gap-1.5">
          {mois.map((m, i) => {
            const vu = fin || (e != null && i < e.mois), ici = !fin && e?.mois === i, h = (m.total / max) * 80;
            return <span key={i} className="flex-1 rounded-md" style={{ height: Math.max(4, vu ? h : ici ? h * part : 0), background: (vu || ici) && m.total > 0 ? COULEUR[m.parts[0].g] : "rgba(255,255,255,.2)" }} />;
          })}
        </div>
        <button type="button" disabled={!fin || !etapes.length} onClick={() => { setMs(0); setTour(tour + 1); }} className={`relative mt-4 h-11 rounded-full bg-white/15 px-6 font-extrabold hover:bg-white/25 ${fin && etapes.length ? "" : "invisible"}`}>Revoir</button>
      </>)}
    </div>
  );
}
