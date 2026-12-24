"use client";
/**
 * La page d'une course à venir (24/12/2026), comme app/course.tsx dans l'app :
 * le profil en couleurs, quatre consignes au plus, quand manger. Le parcours
 * GPX s'ajoute ici ; il est lu dans le navigateur, seules la distance et
 * l'altitude sont gardées.
 */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dayjs from "dayjs";
import "dayjs/locale/fr";
import { CaretLeft, SunHorizon } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";
import { aGarder, chiffresCourse, lireParcours, mesItineraires, type Chiffres, type Itineraire } from "../plan-course-donnees";
import { devinerSport, dureeTexte, kmTexte, lireGpx, planCourse, SPORTS_COURSE, TEINTES, traceProfil, type Parcours, type Plan, type SportCourse } from "../plan-course";

dayjs.locale("fr");
const CARTE = "rounded-3xl border border-slate-200 bg-white/80";

function Course() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [course, setCourse] = useState<any>(null);
  const [chiffres, setChiffres] = useState<Chiffres | null>(null);
  const [etat, setEtat] = useState<"charge" | "pret" | "absente">("charge");
  const [message, setMessage] = useState("");
  const fichier = useRef<HTMLInputElement>(null);
  const [ajout, setAjout] = useState(false);
  const [liste, setListe] = useState<Itineraire[] | null>(null);
  const [lien, setLien] = useState("");
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    let vivant = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push("/login"); return; }
      const { data } = await supabase.from("absences_competitions").select("*").eq("id", id).maybeSingle();
      if (!vivant) return;
      if (!data) { setEtat("absente"); return; }
      setCourse(data);
      const x = await chiffresCourse(supabase, data).catch(() => null);
      if (vivant) { setChiffres(x); setEtat("pret"); }
    })();
    return () => { vivant = false; };
  }, [id, router]);

  const sport: SportCourse | null = course ? course.sport_course ?? devinerSport(course.name) : null;
  const parcours: Parcours | null = Array.isArray(course?.parcours) ? course.parcours : null;
  const km = Number(course?.distance_km) || (parcours ? parcours[parcours.length - 1][0] : 0);
  const plan = useMemo(() => (sport && km ? planCourse({ ...chiffres, sport, km, dplus: Number(course.elevation_d_plus) || 0, parcours, viseH: course.temps_vise_h }) : null), [sport, km, course, chiffres, parcours]);

  async function garder(patch: Record<string, unknown>) {
    const avant = course;
    setMessage(""); setCourse({ ...course, ...patch });
    const { data, error } = await supabase.from("absences_competitions").update(patch).eq("id", id).select("id");
    if (error || !data?.length) { setCourse(avant); setMessage("Pas enregistré. Réessaie."); }
  }

  async function gpx(f: File | undefined) {
    if (!f) return;
    const g = f.size < 30_000_000 ? lireGpx(await f.text()) : null;
    if (!g) { setMessage("Je n'arrive pas à lire ce fichier. Il faut un fichier GPX avec l'altitude."); return; }
    setAjout(false);
    await garder(aGarder(course, g));
  }

  function ouvrirAjout() {
    setAjout(true); setMessage("");
    if (!liste) mesItineraires(supabase, course.user_id).then((r) => setListe(r.liste ?? [])).catch(() => setListe([]));
  }
  async function prendre(quoi: { id: string } | { lien: string }) {
    setOccupe(true); setMessage("");
    const r = await lireParcours(supabase, course.user_id, quoi).catch(() => ({ erreur: "Pas de réseau.", lu: undefined }));
    setOccupe(false);
    if (!r.lu) { setMessage(r.erreur ?? "Réessaie."); return; }
    setAjout(false); setLien("");
    await garder(aGarder(course, r.lu));
  }

  if (etat === "charge") return <p className="py-16 text-center font-semibold text-slate-400">Chargement…</p>;
  if (etat === "absente") return <p className="py-16 text-center font-semibold text-slate-500">Course introuvable.</p>;
  const jours = dayjs(course.date).diff(dayjs().startOf("day"), "day");

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-4">
      <button onClick={() => router.back()} aria-label="Retour" className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"><CaretLeft size={18} weight="bold" /></button>
      <header>
        <h1 className="text-[32px] font-extrabold leading-tight text-slate-900">{course.name || "Ma course"}</h1>
        <p className="font-semibold text-slate-600">{dayjs(course.date).format("dddd D MMMM")}{jours > 1 ? ` · dans ${jours} jours` : jours === 1 ? " · demain" : jours === 0 ? " · aujourd'hui" : ""}</p>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Type de course">
        {SPORTS_COURSE.map((s) => (
          <button key={s.cle} onClick={() => garder({ sport_course: s.cle })} aria-pressed={s.cle === sport} className={`rounded-full px-4 py-2 text-sm font-bold ${s.cle === sport ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>{s.nom}</button>
        ))}
      </div>

      {plan && <Tuiles km={km} plan={plan} dplus={Number(course.elevation_d_plus) || 0} temperature={chiffres?.temperature ?? null} />}
      {plan && parcours && <Profil parcours={parcours} plan={plan} km={km} />}
      <input ref={fichier} type="file" accept=".gpx,application/gpx+xml" className="hidden" onChange={(e) => { gpx(e.target.files?.[0]); e.target.value = ""; }} />
      {ajout ? (
        <section className={`${CARTE} flex flex-col gap-3 p-4`}>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (lien.trim() && !occupe) prendre({ lien }); }}>
            <input value={lien} onChange={(e) => setLien(e.target.value)} placeholder="Colle un lien Strava" aria-label="Lien Strava" className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[15px]" />
            <button disabled={!lien.trim() || occupe} className="rounded-xl bg-slate-900 px-4 font-bold text-white disabled:opacity-40">{occupe ? "…" : "Prendre"}</button>
          </form>
          <button onClick={() => fichier.current?.click()} className="rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">Choisir un fichier GPX</button>
          {liste === null ? <p className="text-center text-sm text-slate-400">Tes itinéraires Strava…</p> : liste.length > 0 && (
            <div className="max-h-72 overflow-y-auto">
              {liste.map((x) => (
                <button key={x.id} disabled={occupe} onClick={() => prendre({ id: x.id })} className="block w-full border-t border-slate-200 px-1 py-2.5 text-left hover:bg-slate-50">
                  <span className="block font-extrabold text-slate-900">{x.nom}</span>
                  <span className="block text-[13px] font-semibold text-slate-500">{kmTexte(x.km)} km · {x.dplus} m de montée</span>
                </button>
              ))}
            </div>
          )}
          <button onClick={() => setAjout(false)} className="text-sm font-bold text-slate-500">Fermer</button>
        </section>
      ) : parcours
        ? <button onClick={ouvrirAjout} className="self-center text-sm font-bold text-slate-500 hover:text-slate-800">Changer le parcours</button>
        : <button onClick={ouvrirAjout} className="rounded-2xl bg-slate-900 py-3.5 text-[15px] font-bold text-white hover:bg-slate-800">Ajouter le parcours</button>}
      {message && <p role="alert" className="text-center text-sm font-bold text-red-600">{message}</p>}
      {!km && <p className={`${CARTE} p-4 text-center text-sm font-semibold text-slate-600`}>Ajoute le parcours, ou la distance dans la fiche de la course.</p>}

      {plan && (
        <>
          <section className={`${CARTE} px-5 py-1`}>
            {plan.lignes.map((x, i) => (
              <div key={x.titre} className={`flex items-center gap-4 py-3 ${i ? "border-t border-slate-200" : ""}`}>
                <span className="h-9 w-2.5 shrink-0 rounded-full" style={{ background: x.couleur }} />
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold text-slate-900">{x.titre}</span>
                  <span className="block text-[13.5px] font-semibold text-slate-500">{x.sous}</span>
                </span>
                <span className={`max-w-[42%] text-right ${x.unite ? "text-2xl font-black" : "text-[15px] font-extrabold"}`} style={{ color: x.couleur }}>{x.valeur}{x.unite && <span className="text-sm font-extrabold"> {x.unite}</span>}</span>
              </div>
            ))}
          </section>
          {plan.manger && (
            <section className={`${CARTE} flex items-center gap-4 p-4`}>
              <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full border-[3px]" style={{ borderColor: TEINTES.cote }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: TEINTES.cote }} /></span>
              <span><span className="block font-extrabold text-slate-900">{plan.manger.titre}</span><span className="block text-[13.5px] font-semibold text-slate-500">{plan.manger.sous}</span></span>
            </section>
          )}
          {(chiffres?.conseils ?? []).map((t) => (
            <section key={t} className={`${CARTE} flex items-center gap-4 p-4 text-[14.5px] font-semibold text-slate-600`}><SunHorizon size={20} weight="bold" color={TEINTES.cote} className="shrink-0" />{t}</section>
          ))}
        </>
      )}
    </div>
  );
}

function Tuiles({ km, plan, dplus, temperature }: { km: number; plan: Plan; dplus: number; temperature: number | null }) {
  const t: [string, string, string][] = [[kmTexte(km), "km", TEINTES.doux]];
  if (plan.dureeMin) t.push(plan.vise ? [dureeTexte(plan.dureeMin), "visé", "#6d28d9"] : [`${dureeTexte(plan.bas!)} à ${dureeTexte(plan.haut!)}`, "estimé", "#6d28d9"]);
  if (temperature != null) t.push([`${temperature}°`, "au départ", TEINTES.descente]);
  else if (plan.sucre) t.push([`${plan.sucre} g`, "de sucre / h", TEINTES.cote]);
  else if (dplus) t.push([`${Math.round(dplus)} m`, "de montée", TEINTES.cote]);
  return (
    <div className="flex gap-2">
      {t.map(([v, l, c]) => (
        <div key={l} className="rounded-2xl px-1.5 py-3 text-center" style={{ flex: v.length > 8 ? 1.8 : 1, background: `${c}14` }}>
          <div className="text-[17px] font-black sm:text-xl" style={{ color: c }}>{v}</div>
          <div className="text-[12.5px] font-semibold text-slate-600">{l}</div>
        </div>
      ))}
    </div>
  );
}

function Profil({ parcours, plan, km }: { parcours: Parcours; plan: Plan; km: number }) {
  const l = 720, h = 170;
  const pts = traceProfil(parcours, l, h, 24);
  const y = (x: number) => { let i = 1; while (i < pts.length - 1 && pts[i].x < x) i++; const a = pts[i - 1], b = pts[i]; return b.x > a.x ? a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) : a.y; };
  return (
    <section className={`${CARTE} p-3`}>
      <svg viewBox={`0 0 ${l} ${h}`} className="block w-full overflow-visible" role="img" aria-label="Le profil de la course">
        {plan.morceaux.map((m) => {
          const x0 = (m.de / km) * l, x1 = (m.a / km) * l;
          const ligne = [{ x: x0, y: y(x0) }, ...pts.filter((p) => p.x > x0 && p.x < x1), { x: x1, y: y(x1) }].map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
          return <g key={m.de}><path d={`${ligne}L${x1.toFixed(1)} ${h}L${x0.toFixed(1)} ${h}Z`} fill={m.couleur} fillOpacity={0.18} /><path d={ligne} fill="none" stroke={m.couleur} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" /></g>;
        })}
        {plan.ravitos.map((k) => { const x = (k / km) * l, c = Math.max(9, y(x) - 15); return <g key={k}><circle cx={x} cy={c} r={7} fill="#fff" stroke={TEINTES.cote} strokeWidth={2.5} /><circle cx={x} cy={c} r={2.5} fill={TEINTES.cote} /></g>; })}
      </svg>
    </section>
  );
}

export default function Page() {
  return <Suspense><Course /></Suspense>;
}
