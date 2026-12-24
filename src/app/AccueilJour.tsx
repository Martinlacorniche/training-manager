"use client";
// Le haut de l'accueil athlète, comme l'app (App-Coach/components/accueil/Accueil.tsx) :
// la carte du jour en voile de couleur, et les chiffres de la semaine.
import dynamic from "next/dynamic";
import Link from "next/link";
import dayjs from "dayjs";
import { ArrowRight, Bicycle, CaretRight, ChartLineUp, Check } from "@phosphor-icons/react";
import Neige from "./Neige";
import { Frise } from "./DessinSeance";
import { lireDessin } from "./dessin-seance";
import { vignettesDe, type SeancePrevue } from "./vignettes-seance";
import { IconeSport, SPORT_COULEUR, duree } from "./commun";

const BonhommeDuJour = dynamic(() => import("./BonhommeDuJour"), { ssr: false, loading: () => <div className="h-[115px] w-[154px]" /> });

type Seance = SeancePrevue & { id: string; date: string; status?: string | null; rpe?: number | null; title?: string | null; sport?: string | null; planned_hour?: number | null; planned_inter?: string | null; timer_sequence?: unknown; workout_text?: string | null };
const NOIR = "flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-slate-900 text-[15px] font-bold text-white transition hover:bg-slate-800";

/** La séance du jour en grand ; sinon la prochaine de la semaine ; rien à venir : rien. */
export function CarteDuJour<S extends Seance>({ seances, onOuvrir }: { seances: S[]; onOuvrir: (s: S) => void }) {
  const auj = dayjs().format("YYYY-MM-DD");
  const duJour = seances.filter((s) => s.date === auj);
  const aVenir = seances.filter((s) => s.date > auj && s.status !== "valide").sort((a, b) => (a.date < b.date ? -1 : 1));
  const liste = duJour.length ? duJour : aVenir.slice(0, 1);
  if (!liste.length) return null;
  const s = liste.find((x) => x.status !== "valide") ?? liste[0];
  const autres = liste.filter((x) => x !== s);
  const faite = s.status === "valide";
  const couleur = SPORT_COULEUR[s.sport ?? "Autre"] ?? "#2563eb";
  const parties = ["Muscu", "Renfo", "Mobilité"].includes(s.sport ?? "") ? [] : lireDessin(s.workout_text);
  const blocs = parties.length >= 2;
  // Un titre long se coupe à « : » ; la suite passe dessous, en plus petit.
  const entier = String(s.title || s.sport || "Séance").trim();
  const coupe = entier.length > 24 ? entier.indexOf(" : ") : -1;
  const titre = coupe > 0 ? entier.slice(0, coupe) : entier;
  const suite = coupe > 0 ? entier.slice(coupe + 3).replace(/^./, (l) => l.toUpperCase()) : "";
  const reperes = faite ? duree(s.planned_hour) : vignettesDe(s).filter((v) => ["duree", "effort"].includes(v.cle)).map((v) => v.valeur).join(" · ");
  const jour = duJour.length ? "Aujourd'hui" : dayjs(s.date).format("dddd").replace(/^./, (l) => l.toUpperCase());
  return (
    <div className="relative flex h-full flex-col gap-3.5 rounded-[26px] p-4 [&>*:not(:first-child)]:relative" style={{ background: `linear-gradient(135deg, ${couleur}2e, ${couleur}12)` }}>
      <span className="absolute inset-0"><Neige /></span>
      <button type="button" onClick={() => onOuvrir(s)} className="flex flex-1 flex-col justify-center gap-3.5 text-left">
        <span className="flex w-full items-center gap-2">
          <span className="min-w-0 flex-1">
            <span className={`block text-[13px] font-bold ${faite ? "text-green-700" : "text-slate-600"}`}>{jour}{faite ? " · faite ✓" : ""}</span>
            <span className="mt-0.5 block text-2xl font-extrabold leading-tight text-slate-900 [overflow-wrap:anywhere]">{titre}</span>
            {suite && <span className="mt-0.5 block text-[15px] font-bold text-slate-800">{suite}</span>}
            <span className="mt-0.5 block text-sm font-semibold text-slate-600">{reperes}</span>
          </span>
          {!blocs && <span className="shrink-0" aria-hidden><BonhommeDuJour key={s.id} seance={s} largeur={154} couleur={couleur} bouge={!faite} /></span>}
        </span>
        {blocs && <span className="block w-full"><Frise parties={parties} haut={52} /></span>}
      </button>
      {!faite && s.sport === "Vélo" ? <Link href={`/home-trainer?seance=${s.id}`} className={NOIR}><Bicycle size={18} weight="bold" /> Faire sur le home-trainer</Link>
        : faite && s.rpe != null ? <Link href={`/seance/${s.id}`} className={NOIR}><ChartLineUp size={18} weight="bold" /> Voir l&apos;analyse</Link>
        : <button type="button" onClick={() => onOuvrir(s)} className={NOIR}><ArrowRight size={18} weight="bold" /> {faite ? "Donner mon ressenti" : "Ouvrir la séance"}</button>}
      {autres.length > 0 && (
        <div className="-my-1.5">
          {autres.map((x) => (
            <button key={x.id} type="button" onClick={() => onOuvrir(x)} className="flex min-h-10 w-full items-center gap-2 text-left">
              <IconeSport sport={x.sport} size={18} />
              <span className="flex-1 truncate text-sm font-semibold text-slate-600">{x.title || x.sport}</span>
              {x.status === "valide" ? <Check size={17} weight="bold" className="text-green-600" aria-label="Faite" /> : <CaretRight size={16} weight="bold" className="text-slate-400" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Chiffre({ valeur, sur, libelle, couleur }: { valeur: string; sur?: string; libelle: string; couleur: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center rounded-[18px] px-2 py-3" style={{ background: `${couleur}14` }}>
      <div className="whitespace-nowrap text-xl font-extrabold lg:text-2xl" style={{ color: couleur }}>{valeur}{sur && <span className="text-sm text-slate-500">{sur}</span>}</div>
      <div className="max-w-full truncate text-[13px] font-semibold text-slate-600">{libelle}</div>
    </div>
  );
}

const h1 = (h: number) => h.toFixed(1).replace(".", ",").replace(",0", "");

/** Les chiffres de la semaine affichée : séances et temps faits sur prévus, km (hors mode discret), charge. */
export function TuilesSemaine({ faites, total, heures, heuresFaites, km, kmLibelle, charge }: { faites: number; total: number; heures: number; heuresFaites: number; km: number | null; kmLibelle: string; charge: number }) {
  return (
    <div className={`grid h-full gap-2 ${km != null ? "grid-cols-4 lg:grid-cols-2" : "grid-cols-3"}`}>
      <Chiffre valeur={String(faites)} sur={`/${total}`} libelle="séances" couleur="#15803d" />
      <Chiffre valeur={`${h1(heuresFaites)} h`} libelle={`sur ${h1(heures)} h`} couleur="#6d28d9" />
      {km != null && <Chiffre valeur={String(Math.round(km))} libelle={kmLibelle} couleur="#1d4ed8" />}
      <Chiffre valeur={String(Math.round(charge))} libelle="charge" couleur="#b45309" />
    </div>
  );
}
