"use client";
// Force en salle (09/12/2026), pendant de app/forces.tsx et de
// components/coach/ForceSalle.tsx de l'app : la table `forces`, remplie par les
// séances salle de l'app. Lecture seule. Table absente ou vide : rien ne s'affiche.
import { useEffect, useState } from "react";
import dayjs from "dayjs";
import "dayjs/locale/fr";
import { supabase } from "@/lib/supabaseClient";
import { chargeVisee } from "./salle";
import { NOMS_MOUVEMENTS } from "./mouvements-noms";
import CarteMuscles from "./CarteMuscles";
import { depuisSalle } from "./muscles";
import { bilanSalle, voitures, jourCourt, pourSports, type SeanceAvant, type LigneBilan, type Carre } from "./salle-bilan";
import { niveauxMuscles } from "./muscles";
import { resoudreLabel } from "./mouvements-resolution";
import CoeurSeance from "./CoeurSeance";

type Ligne = { mouvement: string; max_kg: number; source: string; maj: string };
export const nomMouvement = (id: string) => { if (NOMS_MOUVEMENTS[id]) return NOMS_MOUVEMENTS[id]; const t = id.replace(/-/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };
const kg = (v: number) => `${String(Math.round(v * 10) / 10).replace(".", ",")} kg`;

function useForces(userId: string | undefined) {
  const [lignes, setLignes] = useState<Ligne[]>([]);
  useEffect(() => {
    if (!userId) return;
    let vivant = true;
    supabase.from("forces").select("mouvement, max_kg, source, maj").eq("user_id", userId).order("maj", { ascending: false })
      .then(({ data, error }) => { if (vivant) setLignes(error || !data ? [] : data.map((r: any) => ({ ...r, max_kg: Number(r.max_kg) }))); },
        () => { if (vivant) setLignes([]); });
    return () => { vivant = false; };
  }, [userId]);
  return lignes;
}

/** Côté athlète : « Ma force en salle », avec les charges pour 6, 8 et 10 répétitions. */
export function MaForceSalle({ userId }: { userId: string | undefined }) {
  const lignes = useForces(userId);
  if (!lignes.length) return null;
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
      <h2 className="font-bold text-slate-800">Ma force en salle</h2>
      <p className="text-sm font-semibold text-slate-500">Ta force, c&apos;est le plus lourd que tu pourrais soulever une seule fois. On ne le teste jamais : elle se calcule avec tes séries, dans l&apos;app.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-extrabold tracking-wider text-slate-400">
              <th className="py-1 pr-3">MOUVEMENT</th><th className="py-1 px-2 text-right">FORCE</th>
              <th className="py-1 px-2 text-right">6 RÉP</th><th className="py-1 px-2 text-right">8 RÉP</th><th className="py-1 pl-2 text-right">10 RÉP</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.mouvement} className="border-t border-slate-100">
                <td className="py-1.5 pr-3 font-bold text-slate-800">{nomMouvement(l.mouvement)}
                  <span className="block text-xs font-semibold text-slate-400">{l.source === "manuel" ? "corrigée à la main" : "d'après tes séries"} · {dayjs(l.maj).locale("fr").format("D MMM YYYY")}</span>
                </td>
                <td className="py-1.5 px-2 text-right font-extrabold text-slate-800 whitespace-nowrap">{kg(l.max_kg)}</td>
                {[6, 8, 10].map((r) => <td key={r} className="py-1.5 px-2 text-right font-bold text-slate-600 whitespace-nowrap">{kg(chargeVisee(l.max_kg, r, 0))}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Côté coach : liste compacte « Force en salle » d'un athlète. */
export function ForceSalleCoach({ userId }: { userId: string | undefined }) {
  const lignes = useForces(userId);
  if (!lignes.length) return null;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm">
      <b className="text-slate-800">Force en salle</b>
      <ul className="mt-1 space-y-0.5">
        {lignes.map((l) => (
          <li key={l.mouvement} className="flex items-baseline gap-2 font-semibold text-slate-600">
            <span className="flex-1 min-w-0 truncate">{nomMouvement(l.mouvement)}</span>
            <span className="font-extrabold text-slate-800 whitespace-nowrap">{kg(l.max_kg)}</span>
            <span className="w-14 text-right text-xs text-slate-400">{dayjs(l.maj).locale("fr").format("D MMM")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Serie = { mouvement?: string; nom?: string; kg: number; reps: number };

const nbKg = (v: number) => String(Math.round(v * 10) / 10).replace(".", ",");
const dureeSalle = (ms: number) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`; };
// Au poids du corps (kg 0, 18/12/2026) : juste le nombre, jamais « 0 kg ».
const detailSeries = (series: Serie[]) => series.map((s, i) => (!(s.kg > 0) ? `${s.reps}` : i === 0 || s.kg !== series[i - 1].kg ? `${nbKg(s.kg)} kg × ${s.reps}` : `${nbKg(s.kg)} × ${s.reps}`)).join(" · ");
const NIVEAU_FOND = ["#e2e8f0", "#fed7aa", "#fdba74", "#f97316", "#c2410c"];

function CarreSalle({ genre, rang, petit }: { genre: Carre; rang: number; petit?: boolean }) {
  const taille = petit ? "w-3.5 h-3.5" : "w-[22px] h-[22px]";
  const style = genre === "fait" ? "bg-blue-600" : genre === "plus" ? "bg-blue-300" : genre === "montee" ? "border-2 border-dashed border-orange-300 scale-75" : "border-2 border-slate-300";
  return <span className={`inline-block rounded-md ${taille} ${style} ${genre === "vide" ? "" : "carre-salle"}`} style={{ animationDelay: `${120 + rang * 70}ms` }} />;
}

function LigneMachineSalle({ l, rang0, ouvert, coach }: { l: LigneBilan; rang0: number; ouvert: boolean; coach?: boolean }) {
  const plus = l.carres.filter((c) => c === "plus").length;
  const montees = l.carres.filter((c) => c === "montee").length;
  const fait = l.series.length > 0;
  const m: { t: string; c?: string }[] = [];
  // Machine ajoutée en cours de séance (18/12/2026) : hors de la dose du coach.
  if (fait && l.ajout) m.push({ t: coach ? "Ajouté en séance. " : "Ajouté par toi. ", c: "text-blue-600" });
  if (!fait) m.push({ t: "Pas fait cette fois." });
  else if (l.essais.length) {
    m.push({ t: "Nouveau. ", c: "text-orange-600" }, { t: `Charge trouvée : ${nbKg(l.kg)} kg.` });
    if (l.prevu) m.push({ t: ` ${l.faites} sur ${l.prevu.series}`, c: l.faites >= l.prevu.series ? "text-green-600" : "text-slate-800" }, { t: plus ? `, et ${plus} en plus.` : "." });
  } else {
    if (l.prevu) m.push({ t: `${l.faites} sur ${l.prevu.series}`, c: l.faites >= l.prevu.series ? "text-green-600" : "text-slate-800" }, { t: plus ? `, et ${plus} en plus.` : "." });
    if (montees) m.push({ t: ` ${montees === 1 ? "La première, plus légère, c'était" : `Les ${montees} premières, plus légères, c'était`} pour monter.` });
    if (l.departKg != null) m.push({ t: ` Monté de ${nbKg(l.departKg)} à ${nbKg(l.kg)} kg en cours de route.` });
  }
  if (fait && l.prevu?.parJambe) m.push({ t: " Une jambe puis l'autre à chaque série." });
  if (fait && l.avant && l.sens === "monte") m.push({ t: ` La dernière fois (${jourCourt(l.avant.date)}) : ${nbKg(l.avant.kg)} kg. ` }, { t: "Ça monte.", c: "text-green-600" });
  if (fait && l.avant && l.sens === "pareil") m.push({ t: ` Comme la dernière fois (${jourCourt(l.avant.date)}).` });
  const escalier = l.essais.length ? [...l.essais, l.kg] : [];
  const max = Math.max(1, ...escalier);
  return (
    <div className={`border-t border-slate-100 py-3 space-y-1.5 ${fait ? "" : "opacity-70"}`}>
      <div className="flex items-baseline gap-2">
        <p className="flex-1 text-[15px] font-extrabold text-slate-800">{l.nom}</p>
        <p className={`text-[15px] font-black ${fait ? "text-slate-800" : "text-slate-400"}`}>{fait ? (l.kg > 0 ? `${nbKg(l.kg)} kg` : "sans charge") : l.prevu ? `${l.prevu.series} × ${l.prevu.reps}` : ""}</p>
      </div>
      {escalier.length ? (
        <div className="flex items-end gap-1 h-[34px]">
          {escalier.map((k, i) => <span key={i} className={`inline-block w-3.5 rounded ${i === escalier.length - 1 ? "bg-orange-600" : "bg-orange-300"}`} style={{ height: Math.max(4, (k / max) * 34) }} />)}
        </div>
      ) : null}
      {l.carres.length ? <div className="flex flex-wrap gap-1.5 items-center">{l.carres.map((c, i) => <CarreSalle key={i} genre={c} rang={rang0 + i} />)}</div> : null}
      <p className="text-sm font-semibold text-slate-600">{m.map((x, i) => <span key={i} className={x.c ? `${x.c} font-black` : ""}>{x.t}</span>)}</p>
      {ouvert && fait ? <p className="text-xs font-semibold text-slate-400">{detailSeries(l.series)}</p> : null}
    </div>
  );
}

/** « La dose du jour » (15/12/2026), pendant de components/BilanSalle.tsx de l'app. Phrases sans « tu » : même vue pour le coach. */
export function BilanSalle({ salle, coach, userId, date, plan, titre }: { salle: any; coach?: boolean; userId?: string | null; date?: string | null; plan?: string | null; titre?: string | null }) {
  const [avant, setAvant] = useState<SeanceAvant[]>([]);
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => {
    if (!userId || !date) return;
    let vivant = true;
    supabase.from("sessions").select("date, salle").eq("user_id", userId).lt("date", date).not("salle", "is", null)
      .order("date", { ascending: false }).limit(30)
      .then(({ data }) => { if (vivant) setAvant((data ?? []).map((d: any) => ({ date: d.date, series: d.salle?.series ?? [] }))); });
    return () => { vivant = false; };
  }, [userId, date]);
  const series: Serie[] = Array.isArray(salle?.series) ? salle.series.filter((s: any) => s && s.kg >= 0 && s.reps > 0) : [];
  if (!series.length) return null;
  const b = bilanSalle(series, avant, plan, titre, (nom) => resoudreLabel(nom.toUpperCase(), "work")?.id);
  b.lignes = b.lignes.map((l) => ({ ...l, nom: l.series[0]?.nom || (l.series.length ? nomMouvement(l.cle) : l.nom) }));
  const score = depuisSalle(series);
  const niveaux = niveauxMuscles(score) as Record<string, number>;
  const courir = pourSports(niveaux);
  const tonnage = Number.isFinite(salle.tonnage) ? Number(salle.tonnage) : Math.round(series.reduce((a, s) => a + s.kg * s.reps, 0));
  const nbV = voitures(tonnage);
  const fcMoy = salle.fcMoy > 0 ? Math.round(salle.fcMoy) : null;
  const fcMax = salle.fcMax > 0 ? Math.round(salle.fcMax) : null;
  const temps = salle.debut > 0 && salle.fin > salle.debut ? dureeSalle(salle.fin - salle.debut) : null;
  const puces = [temps, fcMoy != null ? `Cœur ${fcMoy}${fcMax != null ? ` · max ${fcMax}` : ""}` : null, `${tonnage.toLocaleString("fr-FR")} kg${nbV ? `, environ ${nbV} voiture${nbV > 1 ? "s" : ""}` : ""}`].filter(Boolean) as string[];
  let rang = 0;
  const jauge = b.lignes.filter((l) => l.prevu).map((l) => Array.from({ length: l.prevu!.series }, (_, i) => ({ plein: i < l.faites, rang: rang++ })));
  let rangLigne = 0;
  return (
    <>
    <style>{`@keyframes carreSalle{from{opacity:0}to{opacity:1}}.carre-salle{opacity:0;animation:carreSalle .22s ease-out forwards}@media(prefers-reduced-motion:reduce){.carre-salle{animation:none;opacity:1}}`}</style>
    {b.but ? <p className="text-2xl font-black text-slate-800 leading-tight">{b.but}</p> : null}
    <section className="bg-white rounded-2xl border border-slate-200 p-4">
      {b.dose ? (
        <>
          <p className="text-xs font-extrabold tracking-wider text-slate-500">LA DOSE DU JOUR</p>
          <div className="flex items-baseline gap-2">
            <span className="text-[44px] font-black text-slate-800">{b.dose.faites}</span>
            <span className="font-extrabold text-slate-600">{`série${b.dose.faites > 1 ? "s" : ""} sur ${b.dose.prevues}`}</span>
            <span className={`flex-1 text-right font-black ${b.dose.faites >= b.dose.prevues * 0.6 ? "text-green-600" : "text-slate-800"}`}>{b.dose.verdict}</span>
          </div>
          <div className="flex flex-wrap gap-2.5 my-2">
            {jauge.map((g, i) => <div key={i} className="flex gap-[3px]">{g.map((c) => <CarreSalle key={c.rang} genre={c.plein ? "fait" : "vide"} rang={c.rang} petit />)}</div>)}
          </div>
          <p className="text-sm font-semibold text-slate-600">{b.dose.detail}</p>
        </>
      ) : <p className="text-lg font-black text-slate-800">{`Séance faite : ${b.lignes.length} machine${b.lignes.length > 1 ? "s" : ""}, ${series.length} série${series.length > 1 ? "s" : ""}.`}</p>}
      <div className="flex flex-wrap gap-2 mt-2.5">{puces.map((p) => <span key={p} className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-sm font-extrabold text-slate-700">{p}</span>)}</div>
    </section>
    <section className="bg-white rounded-2xl border border-slate-200 p-4">
      <h3 className="font-bold text-slate-800 mb-1">Machine par machine</h3>
      {b.lignes.some((l) => l.essais.length) && <p className="text-[13px] font-semibold text-slate-600 mb-1"><b className="text-orange-600 font-black">En orange</b>, les essais pour trouver la charge d&apos;une machine nouvelle : ils comptent comme des séries.</p>}
      {b.lignes.map((l) => { const r = rangLigne; rangLigne += l.carres.length; return <LigneMachineSalle key={l.cle} l={l} rang0={r} ouvert={ouvert} coach={coach} />; })}
      <button onClick={() => setOuvert((o) => !o)} className="py-2 text-[13.5px] font-extrabold text-blue-600">{ouvert ? "‹ Cacher le détail des séries" : "› Voir le détail des séries"}</button>
      <div className="border-t border-slate-100 pt-2.5">
        <p className="text-sm font-extrabold text-slate-800">La prochaine fois</p>
        <p className="text-sm font-semibold text-slate-600">L&apos;app retient ces charges et s&apos;en sert pour proposer les prochaines.</p>
      </div>
    </section>
    {Array.isArray(salle.fc) && <CoeurSeance piste={salle.fc} debut={salle.debut} marques={salle.series.map((x: any) => ({ fin: x.fin })).filter((m: any) => m.fin > 0)} userId={userId} />}
    {/* Les muscles travaillés (09/12/2026), et ce qu'ils apportent en course, à vélo et dans l'eau (15/12/2026). */}
    <CarteMuscles score={score} userId={userId} />
    {courir.length ? (
      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
        <p className="text-xs font-extrabold tracking-wider text-slate-500">{coach ? "POUR SES SPORTS" : "POUR TES SPORTS"}</p>
        {courir.map((z) => (
          <p key={z.nom} className="flex items-center gap-2.5 text-sm font-semibold text-slate-600">
            <span className="inline-block w-3 h-3 rounded" style={{ background: NIVEAU_FOND[z.niveau] }} />
            <span><b className="font-black text-slate-800">{z.nom}</b> : {z.role}</span>
          </p>
        ))}
      </section>
    ) : null}
    </>
  );
}
