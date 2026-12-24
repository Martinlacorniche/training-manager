"use client";
/**
 * « Pour les passionnés » de Progrès : les N dernières semaines contre les N
 * précédentes. Même calcul que l'app (App-Coach/app/progression.tsx) : à
 * corriger des deux côtés.
 */
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { buildReading } from "./sessionReading";

const C = { sub: "#64748b", muted: "#94a3b8", blue: "#2563eb", good: "#16a34a", warn: "#dc2626" };
const ORANGE = "#b45309";

const DAY = 86400000;
// Fenêtres proposées. On compare toujours les N dernières semaines aux N précédentes,
// donc il faut charger 2 × la plus longue (+ marge) pour que le « avant » soit complet.
const WINDOWS = [4, 8, 12] as const;
const LOAD_DAYS = 2 * 12 * 7 + 14;
// Minimum de séances DE CHAQUE CÔTÉ. Le seuil portait avant sur le total, ce qui
// laissait passer un « 2 contre 3 » avec la même autorité qu'un « 16 contre 16 ».
// 3 et non 4 : les zones FC n'existent que depuis le backfill de juin, le stock
// exploitable est encore mince et à 4 aucun axe n'atteignait le quota — la page
// n'affichait que des « pas assez de données » sur 3 cartes sur 4.
const MIN_SIDE = 3;

const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

type Sess = {
  date: string; sport?: string; title?: string; planned_inter?: string; intensity?: string;
  session_type?: string | null; rpe?: number | null; planned_hour?: number | null;
  strava_avg_hr?: number | null; strava_distance?: number | null; strava_avg_watts?: number | null;
  strava_hr_drift?: number | null; strava_time_in_zone?: number[] | null;
};

const movingSec = (s: Sess) => (s.strava_time_in_zone || []).reduce((a, b) => a + (b || 0), 0);
// Durée réelle si Strava l'a donnée, sinon la durée prévue par le coach.
const durOf = (s: Sess) => movingSec(s) || (s.planned_hour ? s.planned_hour * 3600 : 0);
// La FTP de l'athlète, posée au chargement : à vélo l'impact se lit sur les watts (21/10/2026).
let FTP_COURANTE: number | null = null;
const readOf = (s: Sess) => buildReading({
  sport: s.sport, intensity: s.intensity, title: s.title, plannedInter: s.planned_inter,
  durationSec: durOf(s) || null, ftpW: FTP_COURANTE, tss: (s as any).strava_tss ?? null,
  timeInZone: s.strava_time_in_zone, hrDrift: s.strava_hr_drift, rpe: s.rpe, sessionType: s.session_type,
});
const typeOf = (s: Sess) => readOf(s).type;

type Pt = { d: string; v: number };
// Deux fenêtres de MÊME durée, accolées, calées sur aujourd'hui. Le découpage se
// faisait avant au milieu de la LISTE de séances : chaque carte comparait donc des
// périodes différentes (efficacité = avril-mai vs juin-juillet, découplage = 2
// sorties vs 3 sur le même mois) sans que la page l'écrive nulle part — et la
// synthèse croisait ces périodes hétérogènes pour conclure sur « ta phase ».
type Split = { older: Pt[]; recent: Pt[]; from: string; mid: string; to: string };
function splitByWindow(points: Pt[], weeks: number, now: number): Split {
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  const days = weeks * 7;
  const mid = iso(now - days * DAY);
  const from = iso(now - 2 * days * DAY);
  return {
    older: points.filter((p) => p.d > from && p.d <= mid),
    recent: points.filter((p) => p.d > mid),
    from, mid, to: iso(now),
  };
}

const avgOf = (a: Pt[]) => a.reduce((s, p) => s + p.v, 0) / a.length;
type Trend = { older: number; recent: number; deltaPct: number; dir: Dir; sp: Split };

// Tendance en %. higherIsBetter=false pour dérive/RPE (baisser = progresser).
// Il faut un écart d'AU MOINS 5% ET d'au moins `minAbs` en valeur brute pour ne pas
// qualifier un 3.2 → 3.3 (bruit) de « plus dur ».
function trend(sp: Split, higherIsBetter: boolean, minAbs = 0): Trend | null {
  if (sp.older.length < MIN_SIDE || sp.recent.length < MIN_SIDE) return null;
  const o = avgOf(sp.older), r = avgOf(sp.recent);
  if (!o) return null;
  const deltaPct = ((r - o) / Math.abs(o)) * 100;
  const meaningful = Math.abs(deltaPct) >= 5 && Math.abs(r - o) >= minAbs;
  const improving = meaningful && (higherIsBetter ? deltaPct > 0 : deltaPct < 0);
  const worsening = meaningful && (higherIsBetter ? deltaPct < 0 : deltaPct > 0);
  return { older: o, recent: r, deltaPct, dir: improving ? "up" : worsening ? "down" : "flat", sp };
}

// Tendance sur une série d'ÉCARTS (déjà normalisés, pouvant être négatifs) : le % n'a
// aucun sens ici (un écart moyen de 0,1 ferait exploser le pourcentage), on compare donc
// en valeur brute. Baisser = progresser.
function trendAbs(sp: Split, minAbs: number): Trend | null {
  if (sp.older.length < MIN_SIDE || sp.recent.length < MIN_SIDE) return null;
  const o = avgOf(sp.older), r = avgOf(sp.recent);
  return { older: o, recent: r, deltaPct: 0, dir: r - o <= -minAbs ? "up" : r - o >= minAbs ? "down" : "flat", sp };
}

type Dir = "up" | "flat" | "down";

// Dire CE QUI manque et de quel côté : un « pas assez de données » nu se lit
// comme un bug, et masquait justement le fait qu'un côté n'avait que 1 séance.
// On ne propose d'élargir la fenêtre QUE si une fenêtre plus large produit vraiment
// un verdict. Le conseil était donné dès qu'il existait une séance plus ancienne — or
// les zones FC ne remontent qu'à juin : passer de 4 à 12 semaines vidait le côté
// « avant » (0 contre 5) au lieu de le remplir. On envoyait l'athlète appuyer sur le
// seul bouton qui empire la page, ce qui la faisait passer pour cassée.
function shortMsg(points: Pt[], sp: Split, what: string, weeks: number, now: number): string {
  const works = WINDOWS.filter((w) => w > weeks).find((w) => {
    const t = splitByWindow(points, w, now);
    return t.older.length >= MIN_SIDE && t.recent.length >= MIN_SIDE;
  });
  return `Il faut 3 ${what}, avant et maintenant (${sp.older.length} avant, ${sp.recent.length} maintenant).${works ? ` Essaie ${works} semaines.` : ""}`;
}

// Barres des deux fenêtres uniquement : la sparkline montrait toute la période
// chargée, donc des séances qui n'entraient pas dans le verdict affiché.
function Barres({ sp }: { sp: Split }) {
  const pts = [...sp.older, ...sp.recent];
  if (pts.length < 2) return null;
  const vals = pts.map((p) => p.v), min = Math.min(...vals), etendue = Math.max(...vals) - min || 1;
  return (
    <div className="mt-3 flex h-12 items-end gap-[3px]">
      {pts.map((p, i) => <div key={`${p.d}-${i}`} title={ddmm(p.d)} className="flex-1 rounded-[3px]" style={{ height: 8 + ((p.v - min) / etendue) * 38, background: p.d > sp.mid ? C.blue : "#c7d7fb" }} />)}
    </div>
  );
}

const FLECHE = { up: "↗", flat: "→", down: "↘" } as const;
const TEINTE = { up: C.good, flat: C.sub, down: C.warn } as const;

/** Une mesure : son verdict, ses barres, ou ce qu'il manque pour conclure. */
function Mesure({ tr, sp, points, quoi, weeks, now, up, down, children }: {
  tr: Trend | null; sp: Split; points: Pt[]; quoi: string; weeks: number; now: number; up: string; down: string; children?: React.ReactNode;
}) {
  if (!tr) return <p className="mt-2 text-sm italic text-slate-400">{shortMsg(points, sp, quoi, weeks, now)}</p>;
  return (
    <>
      <p className="mt-1 text-sm font-bold" style={{ color: TEINTE[tr.dir] }}>{FLECHE[tr.dir]} {tr.dir === "up" ? up : tr.dir === "down" ? down : "Pas de changement"}</p>
      {children}
      <Barres sp={sp} />
      <p className="mt-2 text-xs text-slate-400">Sur {sp.recent.length} séances récentes, comparées à {sp.older.length} avant.</p>
    </>
  );
}

const CARTE = "rounded-2xl border border-slate-200 bg-white p-5";

export function ProgresDetail({ userId, etatsExistent }: { userId: string; etatsExistent: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <div>
      <button onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} className="flex w-full items-center justify-between py-2 text-left text-sm font-bold text-slate-500 hover:text-slate-800">
        Pour les passionnés : les indicateurs détaillés <span aria-hidden>{ouvert ? "▴" : "▾"}</span>
      </button>
      {ouvert && <Detail key={userId} userId={userId} etatsExistent={etatsExistent} />}
    </div>
  );
}

function Detail({ userId, etatsExistent }: { userId: string; etatsExistent: boolean }) {
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<Sess[]>([]);
  const [veloRef, setVeloRef] = useState<{ d: string; fc: number }[]>([]);
  const [cpVelo, setCpVelo] = useState<{ w: number; dernierMax: string | null } | null>(null);
  const [weeks, setWeeks] = useState<number>(WINDOWS[0]);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let vivant = true;
    (async () => {
      const depuis = new Date(Date.now() - LOAD_DAYS * DAY).toISOString().slice(0, 10);
      const [{ data }, { data: am }, { data: ana }, { data: cp }] = await Promise.all([
        supabase.from("sessions")
          .select("date, sport, title, planned_inter, intensity, session_type, rpe, planned_hour, strava_avg_hr, strava_distance, strava_avg_watts, strava_hr_drift, strava_time_in_zone, strava_tss")
          .eq("user_id", userId).eq("status", "valide").gte("date", depuis).order("date", { ascending: true }),
        supabase.from("athlete_metrics").select("ftp_w").eq("user_id", userId).maybeSingle(),
        supabase.from("activite_analyse").select("jour, fc_reference, activites!inner(sport)")
          .eq("user_id", userId).eq("activites.sport", "Vélo").not("fc_reference", "is", null).gte("jour", depuis).order("jour"),
        supabase.from("vitesse_critique").select("cs, efforts").eq("user_id", userId).eq("sport", "velo")
          .order("jour", { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (!vivant) return;
      FTP_COURANTE = am?.ftp_w ? Number(am.ftp_w) : null;
      setSessions((data as Sess[]) || []);
      setVeloRef(((ana as any[]) || []).map((x) => ({ d: x.jour, fc: Number(x.fc_reference) })).filter((x) => x.fc > 0));
      if (cp?.cs) {
        const maxis = ((cp.efforts as any[]) || []).filter((e) => e.max).map((e) => String(e.jour)).sort();
        setCpVelo({ w: Number(cp.cs), dernierMax: maxis.at(-1) ?? null });
      }
      setLoading(false);
    })();
    return () => { vivant = false; };
  }, [userId]);

  // Axe 1 — Efficacité aérobie : à cœur égal, tu avances plus (course) ou tu pousses plus fort (vélo).
  // Course = mètres par battement sur footings faciles ; Vélo = watts par battement.
  // MÊME filtre des deux côtés : sur une séance dure, le ratio grimpe mécaniquement
  // (l'anaérobie donne des watts que le cœur ne « paye » pas encore) — mélanger les
  // intensités ferait passer un simple changement de contenu pour un gain de forme.
  //
  // Ce filtre est MESURÉ, pas planifié. Le type prévu se trompait dans les
  // deux sens : il jetait les 45 activités importées de Strava sans plan (« Morning
  // Ride », « Course à pied le midi ») — toutes classées « libre », dont des footings à
  // 0 % en zone haute — et laissait entrer des séances étiquetées « endurance » ou
  // « récup » passées à 48-56 % dans les zones hautes. Ce qui compte pour une mesure
  // d'efficacité aérobie, c'est ce que le cœur a RÉELLEMENT fait.
  const easy = (s: Sess) => {
    const t = s.strava_time_in_zone;
    if (!t || t.length < 2) return false;
    const tot = t.reduce((a, b) => a + (b || 0), 0);
    if (!tot) return false;
    return ((t[t.length - 1] || 0) + (t[t.length - 2] || 0)) / tot < 0.25;
  };
  // TRAIL EXCLU. À cardio égal un trail rend ~35 % de moins qu'un footing route (on grimpe
  // au lieu d'avancer) : la distance brute y mesure le dénivelé, pas l'efficacité. Deux trails
  // tombant du même côté de la comparaison suffisaient à afficher « En baisse · -8 % » alors
  // que les footings route étaient parfaitement stables. À réintégrer le jour où cette page
  // chargera les flux : la distance équivalente-plat (GAP), déjà stockée, neutralise la pente.
  const runEffRaw = sessions
    .filter((s) => s.sport === "Run" && easy(s))
    .map((s) => { const sec = movingSec(s); const hr = s.strava_avg_hr || 0; const dist = s.strava_distance || 0; return { d: s.date, sec, hr, dist }; })
    .filter((p) => p.sec > 0 && p.hr > 0 && p.dist > 0)
    .map((p) => ({ d: p.d, v: p.dist / (p.hr * (p.sec / 60)) }));
  // Vélo (20/10/2026, Martin : « on devrait comparer les watts avec le cardio ») :
  // l'ancienne mesure divisait la puissance MOYENNE de toute la sortie par le cœur
  // moyen — les descentes à 0 W et le relief de Toulon décidaient du verdict. On lit
  // désormais le cœur à puissance de référence sur les passages réguliers, chaleur
  // corrigée (activite_analyse.fc_reference) : moins de battements = plus de watts
  // pour le même cœur. L'inverse est pris pour que « plus haut = mieux ».
  const veloEffRaw = veloRef.map((x) => ({ d: x.d, v: 100 / x.fc }));
  // Chaque discipline en % de TA norme dans ce sport : 105 = 5 % mieux que ton habitude.
  // Les deux séries restent SÉPARÉES. Fusionnées, elles produisaient un indice dont la valeur
  // dépendait de ta répartition course/vélo — et surtout elles se masquaient l'une l'autre :
  // course à -16 % et vélo à +1 % donnaient « Stable », le sport majoritaire diluant l'autre.
  const normSeries = (pts: { d: string; v: number }[]) => {
    if (!pts.length) return [];
    const mean = pts.reduce((s, p) => s + p.v, 0) / pts.length;
    return mean ? pts.map((p) => ({ d: p.d, v: (p.v / mean) * 100 })) : [];
  };
  const runEffPoints = normSeries(runEffRaw);
  const veloEffPoints = normSeries(veloEffRaw);
  const runEffSplit = splitByWindow(runEffPoints, weeks, now);
  const veloEffSplit = splitByWindow(veloEffPoints, weeks, now);
  const runEffTrend = trend(runEffSplit, true, 2);
  const veloEffTrend = trend(veloEffSplit, true, 2);
  // Direction unique pour la synthèse : les deux sports d'accord → cette direction ; en
  // désaccord → rien de net, on ne fait pas la moyenne de signaux contraires.
  const effDir: Dir | null = (() => {
    const ds = [runEffTrend?.dir, veloEffTrend?.dir].filter(Boolean) as Dir[];
    if (!ds.length) return null;
    if (ds.length === 1) return ds[0];
    return ds[0] === ds[1] ? ds[0] : "flat";
  })();

  // Axe 2 — Découplage cardiaque. La dérive ne veut dire quelque chose que sur un effort
  // CONTINU et assez long : sur du fractionné elle ne mesure que la structure de la séance
  // (les répétitions font monter la FC), pas l'endurance. D'où le même filtre + 40 min mini.
  // TRAIL EXCLU ici aussi : la dérive compare la 1re et la 2e moitié de la sortie, donc
  // sur un parcours qui monte puis descend elle mesure le profil, pas l'endurance
  // (Sentier des roches : -19,9 % ; Faron « sortie douce » : +14,7 %).
  // COURSE SUR ROUTE SEULEMENT (revue multisport, 27/09) : la dérive à vélo, en home-trainer
  // (qui chauffe faute d'air) ou en natation ne se lit pas sur la même échelle.
  const driftPoints = sessions
    .filter((s) => s.sport === "Run" && s.strava_hr_drift != null && easy(s) && durOf(s) >= 2400)
    .map((s) => ({ d: s.date, v: Number(s.strava_hr_drift) }));
  const driftSplit = splitByWindow(driftPoints, weeks, now);
  const driftTrend = trend(driftSplit, false, 1);

  // Axe 3 — Ressenti vs impact réel, tous sports d'endurance confondus (même lecture que
  // l'écran d'analyse). Le RPE seul suit surtout la charge du moment : en bloc dur il monte
  // même si tu progresses. En le rapportant à l'impact objectif (zones FC) on neutralise la
  // phase d'entraînement. Ici PAS de filtre de type — c'est justement l'intérêt : l'impact
  // mesuré s'adapte à l'intensité, donc une VMA et un footing sont comparables.
  // En revanche on écarte le renfo/muscu : dur dans la tête, léger pour le cœur, l'écart y
  // est biaisé par nature et bougerait au gré de ton volume de muscu.
  // COMPÉTITIONS EXCLUES. C'est le cas où ressenti et coût divergent PAR NATURE : on va
  // au bout, le RPE plafonne à 10 pendant que le coût mesuré sature plus bas. Huit courses
  // MyWhoosh tombées dans la même fenêtre suffisaient à afficher « Tu encaisses mieux
  // qu'avant » — le verdict décrivait le calendrier de courses, pas la forme.
  const CARDIO_SPORTS = ["Run", "Trail", "Vélo", "Natation"];
  const gapPoints = sessions
    .filter((s) => CARDIO_SPORTS.includes(s.sport || "") && typeOf(s) !== "competition")
    .map((s) => ({ d: s.date, r: readOf(s) }))
    .filter((p) => p.r.rpe != null && p.r.cost != null)
    .map((p) => ({ d: p.d, v: (p.r.rpe as number) - (p.r.cost as number) }));
  const gapSplit = splitByWindow(gapPoints, weeks, now);
  const gapTrend = trendAbs(gapSplit, 0.5);

  // Fenêtre de départ = la plus courte qui rend le plus d'axes lisibles. Ouvrir sur 4
  // semaines par défaut laissait les trois cartes vides dès qu'un côté comptait moins de
  // MIN_SIDE séances (cas réel : 1 footing facile « avant » contre 4 « récents »), alors
  // que 8 semaines donnaient un verdict partout. Choisi une seule fois, au chargement :
  // ensuite c'est l'athlète qui pilote le sélecteur.
  const [autoPicked, setAutoPicked] = useState(false);
  useEffect(() => {
    if (loading || autoPicked) return;
    setAutoPicked(true);
    const readable = (w: number) => [runEffPoints, veloEffPoints, driftPoints, gapPoints].filter((p) => {
      const t = splitByWindow(p, w, now);
      return t.older.length >= MIN_SIDE && t.recent.length >= MIN_SIDE;
    }).length;
    setWeeks(WINDOWS.reduce<number>((best, w) => (readable(w) > readable(best) ? w : best), WINDOWS[0]));
  }, [loading]);

  // Bornes de la fenêtre, communes aux trois cartes → affichées une fois en en-tête.
  const bounds = splitByWindow([], weeks, now);
  // Phrase écrite du point de vue de l'ATHLÈTE, comme le verdict au-dessus. Elle était
  // tournée côté charge (« tes séances te coûtent 0,8 de plus que ton ressenti »), ce qui
  // se lisait comme une mauvaise nouvelle juste sous « Tu encaisses mieux qu'avant ».
  const gapPhrase = (v: number) => {
    if (Math.abs(v) < 0.25) return "au niveau exact de la charge mesurée";
    const n = Math.abs(v).toFixed(1).replace(".", ",");
    const pt = Math.abs(v) >= 2 ? "points" : "point";
    return v < 0 ? `${n} ${pt} en dessous de la charge mesurée` : `${n} ${pt} au-dessus de la charge mesurée`;
  };

  // Synthèse — les axes 1 et 2 mesurent la MACHINE (cardio), l'axe 3 la PERCEPTION.
  // C'est leur divergence qui informe : un corps qui progresse pendant que le ressenti
  // s'alourdit, aucune carte prise seule ne le voit. On ne se prononce qu'à partir de
  // deux axes qui bougent vraiment — sinon on interpréterait du bruit.
  // Seuls les axes MESURÉS sur la fenêtre commune comptent (trend renvoie null en
  // dessous de MIN_SIDE séances de chaque côté) : la synthèse croisait auparavant
  // trois axes calculés sur trois périodes distinctes.
  const val = (d?: Dir | null) => (d === "up" ? 1 : d === "down" ? -1 : 0);
  const machine = val(effDir) + val(driftTrend?.dir);
  const percept = val(gapTrend?.dir);
  const movingAxes = [effDir, driftTrend?.dir, gapTrend?.dir].filter((d) => d && d !== "flat").length;
  const phase = (() => {
    if (movingAxes < 2) return null;
    if (machine > 0 && percept > 0) return effDir === "flat"
      ? { label: "Tu es frais", color: C.good, text: "Ton cardio tient et tes séances te pèsent moins : typique d'une fin de bloc réussie ou d'un affûtage. Le chrono devrait suivre." }
      : { label: "Forme montante", color: C.good, text: "Ta machine s'améliore et tes séances te pèsent moins. C'est du vrai progrès, pas un coup de forme : bon moment pour viser un peu plus haut." };
    if (machine > 0 && percept < 0) return { label: "Fatigue hors entraînement", color: ORANGE, text: "Ton cardio progresse, mais tes séances te pèsent de plus en plus. Ça vient rarement de l'entraînement : sommeil, stress, boulot. C'est le signal qui arrive avant la baisse de performance." };
    if (machine < 0 && percept < 0) return { label: "Surcharge", color: C.warn, text: "Cardio qui se dégrade et ressenti qui monte : les deux partent ensemble. Allège une semaine avant que ça ne se paye plus cher." };
    if (machine < 0 && percept > 0) return { label: "Reprise en douceur", color: C.blue, text: "Tes séances te paraissent faciles mais ton cardio recule : le plus souvent tu en fais moins, ou moins dur. Ce n'est pas un gain de forme." };
    if (machine > 0) return { label: "La machine progresse", color: C.good, text: "Ton cardio s'améliore. Renseigne ton ressenti sur plus de séances pour savoir si ta tête suit." };
    if (machine < 0) return { label: "La machine décroche", color: ORANGE, text: "Ton cardio recule sur cette période. À confirmer avec ton ressenti sur les prochaines séances." };
    return { label: "Signaux contradictoires", color: C.sub, text: "Tes signaux ne vont pas dans le même sens : rien de net à en tirer pour l'instant." };
  })();

  if (loading) return <p className="py-4 text-sm text-slate-400">Chargement…</p>;
  const age = cpVelo?.dernierMax ? Math.round((now - Date.parse(cpVelo.dernierMax)) / DAY) : null;
  return (
    <div className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-slate-500">Comparer</span>
          {WINDOWS.map((w) => (
            <button key={w} onClick={() => setWeeks(w)} aria-pressed={w === weeks} className={`rounded-full border px-3 py-1 text-sm font-bold ${w === weeks ? "border-blue-600 bg-blue-50 text-blue-600" : "border-slate-200 bg-white text-slate-500"}`}>{w} sem.</button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-400">{ddmm(bounds.mid)} → {ddmm(bounds.to)}, comparé à {ddmm(bounds.from)} → {ddmm(bounds.mid)}. Sans tenir compte de la chaleur.</p>
      </div>

      <section className={CARTE}>
        <h2 className="font-bold text-slate-800">Efficacité</h2>
        <h3 className="mt-3 text-sm font-bold text-slate-700">Course</h3>
        <Mesure tr={runEffTrend} sp={runEffSplit} points={runEffPoints} weeks={weeks} now={now} quoi="footings faciles avec cardio"
          up="Plus vite pour le même effort" down="Moins vite pour le même effort" />
        <h3 className="mt-4 border-t border-slate-100 pt-3 text-sm font-bold text-slate-700">Vélo</h3>
        <Mesure tr={veloEffTrend} sp={veloEffSplit} points={veloEffPoints} weeks={weeks} now={now} quoi="sorties vélo avec cardio et puissance"
          up="Plus de watts pour le même cœur" down="Moins de watts pour le même cœur" />
        {cpVelo && <p className="mt-3 text-sm text-slate-500"><strong className="text-slate-800">Puissance critique : {Math.round(cpVelo.w)} W</strong>
          {cpVelo.dernierMax ? ` · dernier effort à fond le ${ddmm(cpVelo.dernierMax)}` : ""}
          {age == null || age > 42 ? ". Trop ancien pour parler de progrès : un effort à fond de 5 à 20 min la remettra à jour." : "."}</p>}
      </section>

      <section className={CARTE}>
        <h2 className="font-bold text-slate-800">Endurance</h2>
        <Mesure tr={driftTrend} sp={driftSplit} points={driftPoints} weeks={weeks} now={now} quoi="footings de 40 min avec cardio"
          up="Le cœur s'emballe moins en fin de sortie" down="Le cœur s'emballe plus qu'avant en fin de sortie" />
      </section>

      <section className={CARTE}>
        <h2 className="font-bold text-slate-800">Ressenti</h2>
        <Mesure tr={gapTrend} sp={gapSplit} points={gapPoints} weeks={weeks} now={now} quoi="séances avec ressenti et cardio"
          up="Les séances passent mieux qu'avant" down="Les séances coûtent plus qu'avant">
          {gapTrend && <p className="mt-2 text-sm text-slate-500">Séances notées {gapPhrase(gapTrend.recent)} (avant : {gapPhrase(gapTrend.older)}).</p>}
        </Mesure>
      </section>

      {/* Remplacée par l'état dès qu'il existe : pas deux synthèses qui se contredisent. */}
      {!etatsExistent && phase && (
        <section className={CARTE}>
          <h2 className="font-bold" style={{ color: phase.color }}>{phase.label}</h2>
          <p className="mt-2 text-sm text-slate-500">{phase.text}</p>
        </section>
      )}
    </div>
  );
}
