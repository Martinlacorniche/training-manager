"use client";
import { useEffect, useState } from "react";
import { ProfilPhysique } from "../../ProfilPhysique";
import { ReglagesGrossesse } from "../../ReglagesGrossesse";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Heart, Watch, Robot, UserCircleGear } from "@phosphor-icons/react";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
// Le connecteur passe par notre domaine (relais Netlify, Site-Coach/netlify.toml) :
// sous le domaine Supabase, Claude affichait « échec » à la connexion.
const LIEN_MCP = "https://ngsportcoaching.com/mcp";

// Réglages de l'athlète sur le site : les mêmes que dans l'app
// (App-Coach, app/ConnectionsModal.tsx et app/SettingsModal.tsx) — la
// montre via intervals.icu, le partage de l'état avec le coach, et le
// connecteur IA. Mêmes fonctions et mêmes règles côté serveur.

type Bouton = { texte: string; valeur: string; genre?: "annuler" | "danger" | "principal" };
type Dialogue = { titre: string; texte: string[]; boutons: Bouton[]; couleur: string; resolve: (v: string | null) => void };

type Moi = { id_auth: string; coach_id: string | null; partner_id: string | null; duo_code: string | null; strava_athlete_id: string | number | null; partage_etat_coach: boolean | null; partage_informe_le: string | null; consentement_ia_le: string | null; suunto_relie_le: string | null };

function Reglages() {
  const router = useRouter();
  const [moi, setMoi] = useState<Moi | null>(null);
  const [icu, setIcu] = useState(false);
  const [mcp, setMcp] = useState<{ created_at: string; last_used_at: string | null } | null>(null);
  const [cle, setCle] = useState("");
  const [lienFrais, setLienFrais] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [copie, setCopie] = useState(false);
  // Zones cardiaques (même carte que l'app, App-Coach app/SettingsModal.tsx).
  const [zones, setZones] = useState<number[] | null>(null);
  const [zonesSource, setZonesSource] = useState<{ source: string | null; le: string | null }>({ source: null, le: null });
  // Zones vélo : affichées seulement quand la rampe a mesuré la FC max vélo (02/11/2026).
  const [zonesVelo, setZonesVelo] = useState<{ zones: number[]; le: string | null } | null>(null);
  // Nos propres fenêtres plutôt que confirm() du navigateur, comme dans l'app.
  const [dialogue, setDialogue] = useState<Dialogue | null>(null);
  const demander = (d: Omit<Dialogue, "resolve">) => new Promise<string | null>((resolve) => setDialogue({ ...d, resolve }));
  const confirmer = async (titre: string, texte: string[], ok: string, genre: "danger" | "principal", couleur: string) =>
    (await demander({ titre, texte, couleur, boutons: [{ texte: "Annuler", valeur: "non", genre: "annuler" }, { texte: ok, valeur: "oui", genre }] })) === "oui";
  const repondre = (v: string | null) => { dialogue?.resolve(v); setDialogue(null); };

  async function charger() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.push("/login"); return; }
    const [{ data: u }, { data: secret }, { data: m }] = await Promise.all([
      supabase.from("users").select("id_auth, coach_id, partner_id, duo_code, strava_athlete_id:strava_athlete_id::text, partage_etat_coach, partage_informe_le, consentement_ia_le, suunto_relie_le").eq("id_auth", session.user.id).single(),
      supabase.rpc("intervals_est_connecte"),
      supabase.rpc("mcp_token_status"),
    ]);
    setMoi(u as Moi);
    const { data: am } = await supabase.from("athlete_metrics").select("hr_zones, zones_source, zones_le").eq("user_id", session.user.id).maybeSingle();
    setZones(Array.isArray(am?.hr_zones) && am.hr_zones.length === 5 ? am.hr_zones : null);
    setZonesSource({ source: am?.zones_source ?? null, le: am?.zones_le ?? null });
    const { data: zv } = await supabase.rpc("zones_fc_velo", { p_user: session.user.id });
    setZonesVelo(zv?.mesuree && Array.isArray(zv.zones) ? { zones: zv.zones.map(Number), le: zv.le ?? null } : null);
    setIcu(!!secret);
    setMcp(Array.isArray(m) ? m[0] ?? null : m ?? null);
  }
  useEffect(() => {
    charger();
    // Retour de la page d'accord Suunto (suunto-oauth-callback).
    const r = new URLSearchParams(window.location.search).get("suunto");
    if (r) {
      const raison = new URLSearchParams(window.location.search).get("reason");
      setMessage(r === "success" ? "Ta Suunto est reliée : tes sorties et tes nuits arriveront toutes seules."
        : raison === "athlete_taken" ? "Ce compte Suunto est déjà relié à un autre compte." : "La liaison avec Suunto a échoué, réessaie.");
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  async function jeton() {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token;
  }

  async function brancher(apiKey: string | null) {
    if (!moi) return;
    setOccupe(true); setMessage(null);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/connect-intervals`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await jeton()}` },
        body: JSON.stringify({ athleteId: moi.id_auth, apiKey }),
      });
      const data = await res.json();
      if (data.error === "cle_invalide") { setMessage("intervals.icu n'a pas reconnu cette clé. Vérifie que tu l'as copiée en entier."); return; }
      if (data.error) throw new Error(data.error);
      setMessage(apiKey ? (data.nom ? `Compte intervals.icu de ${data.nom} branché.` : "Compte intervals.icu branché.") : "intervals.icu débranché.");
      setCle("");
      await charger();
    } catch (e: any) {
      setMessage(e.message ?? "Connexion impossible.");
    } finally { setOccupe(false); }
  }

  async function basculerPartage(v: boolean) {
    if (!moi) return;
    const maj = { partage_etat_coach: v, partage_informe_le: moi.partage_informe_le ?? new Date().toISOString() };
    setMoi({ ...moi, ...maj });
    const { error } = await supabase.from("users").update(maj).eq("id_auth", moi.id_auth);
    if (error) { setMoi(moi); setMessage(error.message); }
  }

  // Brancher son assistant IA, c'est transmettre à un tiers (Anthropic) ses
  // données d'entraînement ET de santé : accord explicite, enregistré, exigé
  // aussi côté serveur (mcp_issue_token refuse sans lui).
  async function genererLien() {
    if (!moi?.consentement_ia_le) {
      const ok = await confirmer("Partager tes données avec ton assistant IA", [
        "Avec ce lien, ton assistant (Claude, d'Anthropic) pourra lire ton planning, tes séances, ton ressenti et ton suivi, y compris ton sommeil et ta récupération si ta montre les envoie.",
        "Il agit avec tes droits dans l'app, ni plus ni moins, et te demande toujours avant de modifier quoi que ce soit.",
        "Tu peux couper l'accès à tout moment ici.",
      ], "J'accepte", "principal", "violet");
      if (!ok) return;
      const { error } = await supabase.from("users").update({ consentement_ia_le: new Date().toISOString() }).eq("id_auth", moi!.id_auth);
      if (error) { setMessage(error.message); return; }
    }
    if (mcp && !(await confirmer("Régénérer le lien ?", ["L'ancien lien sera désactivé : il faudra coller le nouveau dans ton assistant."], "Régénérer", "principal", "violet"))) return;
    setOccupe(true);
    const { data, error } = await supabase.rpc("mcp_issue_token");
    setOccupe(false);
    if (error) { setMessage(error.message); return; }
    await charger();
    setLienFrais(`${LIEN_MCP}/${data}`);
  }

  async function revoquer() {
    if (!(await confirmer("Révoquer le lien ?", ["L'assistant n'aura plus accès à ton entraînement."], "Révoquer", "danger", "rose"))) return;
    setOccupe(true);
    await supabase.rpc("mcp_revoke_tokens");
    setOccupe(false); setLienFrais(null);
    await charger();
  }

  async function connecterStrava() {
    const { data, error } = await supabase.functions.invoke("strava-connect", { body: { web: true } });
    if (error || !data?.url) { setMessage("La connexion Strava a échoué, réessaie."); return; }
    window.location.href = data.url;
  }
  async function deconnecterStrava() {
    if (!moi || !(await confirmer("Déconnecter Strava ?", ["La synchronisation automatique sera désactivée."], "Déconnecter", "danger", "rose"))) return;
    await supabase.from("users").update({ strava_athlete_id: null }).eq("id_auth", moi.id_auth);
    await charger();
  }
  // Montre Suunto en direct (10/12/2026), comme dans l'app.
  async function relierSuunto() {
    const { data, error } = await supabase.functions.invoke("suunto-connect", { body: { web: true } });
    if (error || !data?.url) { setMessage("La liaison avec Suunto a échoué, réessaie."); return; }
    window.location.href = data.url;
  }
  async function delierSuunto() {
    if (!(await confirmer("Délier ta Suunto ?", ["Tes sorties et tes nuits n'arriveront plus en direct de ta montre."], "Délier", "danger", "rose"))) return;
    const { data, error } = await supabase.functions.invoke("suunto-connect", { body: { deconnecter: true } });
    if (error || !data?.ok) { setMessage("Impossible de délier ta Suunto, réessaie."); return; }
    await charger();
  }
  async function enregistrerZones() {
    if (!moi || !zones) return;
    const z = zones.map((x) => Math.round(Number(x) || 0));
    if (z.some((x, i) => i > 0 && x <= z[i - 1])) { setMessage("Chaque zone doit commencer plus haut que la précédente."); return; }
    const { error } = await supabase.from("athlete_metrics").upsert({ user_id: moi.id_auth, hr_zones: z, zones_source: "manuel" }, { onConflict: "user_id" });
    if (error) { setMessage(error.message); return; }
    setZonesSource({ source: "manuel", le: null });
    // Et dans intervals.icu, pour les séances envoyées à la montre.
    const { data: icuZ } = await supabase.functions.invoke("zones-icu", { body: { athleteId: moi.id_auth } });
    setMessage(icuZ?.envoye ? "Zones enregistrées et envoyées à intervals.icu : tes séances viseront ces pulsations." : "Zones enregistrées.");
  }

  // Rejoindre son coach et son duo, supprimer son compte (24/12/2026) : comme dans l'app.
  const [codeCoach, setCodeCoach] = useState("");
  const [codeDuo, setCodeDuo] = useState("");
  async function rejoindreCoach() {
    if (!moi) return;
    const { data, error } = await supabase.rpc("coach_par_code", { p_code: codeCoach.trim() });
    if (error || !data) { setMessage(error ? (/essais/i.test(error.message) ? error.message : "Ça n'a pas marché, réessaie dans un instant.") : "Ce code ne correspond à aucun coach. Vérifie-le avec lui."); return; }
    const { error: lien } = await supabase.from("users").update({ coach_id: data }).eq("id_auth", moi.id_auth);
    setMessage(lien ? "Ça n'a pas marché, réessaie dans un instant." : "Ton coach est relié à ton compte.");
    setCodeCoach("");
    await charger();
  }
  async function codeDuoNeuf() {
    const { error } = await supabase.rpc("nouveau_code_duo");
    if (error) { setMessage("Le code n'a pas pu être créé, réessaie."); return; }
    await charger();
  }
  async function lierDuo() {
    const { error } = await supabase.rpc("lier_duo", { p_code: codeDuo.trim() });
    if (error) { setMessage(error.message); return; }
    setCodeDuo(""); setMessage("Votre duo est créé.");
    await charger();
  }
  async function quitterDuo() {
    if (!moi?.partner_id || !(await confirmer("Quitter ton duo ?", ["Vous ne verrez plus vos programmes."], "Quitter", "danger", "rose"))) return;
    const { error } = await supabase.rpc("unlink_duo", { my_id: moi.id_auth, partner_id: moi.partner_id });
    if (error) { setMessage("Ça n'a pas marché, réessaie."); return; }
    await charger();
  }
  async function supprimerCompte() {
    if (!(await confirmer("Supprimer ton compte ?", ["Tes séances, tes sorties et tes réglages seront effacés pour toujours."], "Supprimer", "danger", "rose"))) return;
    if (!(await confirmer("Tu es sûr ?", ["On ne pourra pas revenir en arrière."], "Oui, tout effacer", "danger", "rose"))) return;
    const { data, error } = await supabase.functions.invoke("supprimer-compte", { body: { confirmer: "SUPPRIMER" } });
    if (error || data?.status !== "supprime") { setMessage("Pas supprimé. Vérifie ta connexion et réessaie."); return; }
    await supabase.auth.signOut({ scope: "local" });
    router.push("/login");
  }

  const coache = !!moi?.coach_id && moi.coach_id !== moi.id_auth;
  const carte = "bg-white rounded-2xl border border-slate-200 p-5 space-y-3";

  return (
    <div className="max-w-[1500px] space-y-5">
        <h1 className="text-[28px] font-extrabold text-slate-800">Réglages</h1>
        {message && <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm p-3">{message}</div>}
      {/* Grand écran : les cartes en deux colonnes (05/11), plus de colonne étroite au milieu. */}
      <div className="columns-1 lg:columns-2 gap-5 [&>*]:break-inside-avoid [&>*]:mb-5">

        <ProfilPhysique className={carte} />

        {/* MODE GROSSESSE (15/10/2026) : invisible sauf comptes autorisés */}
        <ReglagesGrossesse className={carte} />

        {zones && (
          <section className={carte}>
            <h2 className="font-bold text-slate-800">Zones cardiaques ❤️</h2>
            <p className="text-xs text-slate-400">
              {zonesSource.source === "calibrage" ? `Réglées par ton calibrage${zonesSource.le ? ` du ${zonesSource.le.slice(8, 10)}/${zonesSource.le.slice(5, 7)}` : ""}` : zonesSource.source === "manuel" ? "Réglées à la main" : zonesSource.source === "estime" ? "Estimées d'après tes sorties (fais un calibrage pour les affiner)" : "Importées de Strava"} · borne basse de chaque zone (bpm)
            </p>
            {zones.map((z, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-8 font-extrabold text-slate-700">Z{i + 1}</span>
                <input type="number" value={z} disabled={i === 0} onChange={(e) => setZones(zones.map((x, j) => (j === i ? Number(e.target.value) : x)))}
                  className="w-20 rounded-lg border border-slate-200 p-1.5 text-center font-bold text-slate-800 disabled:text-slate-400" />
                <span className="text-sm text-slate-400">{i < 4 ? `– ${zones[i + 1] - 1} bpm` : "et +"}</span>
              </div>
            ))}
            {zonesVelo && (
              <div className="rounded-lg bg-slate-50 p-2.5">
                <p className="text-sm font-extrabold text-slate-700">🚴 À vélo : {zonesVelo.zones.slice(1).map((z, i) => `Z${i + 2} ${z}`).join(" · ")}</p>
                <p className="text-xs text-slate-400 mt-0.5">Calculées depuis ton cœur max à vélo{zonesVelo.le ? ` (rampe du ${zonesVelo.le.slice(8, 10)}/${zonesVelo.le.slice(5, 7)})` : ""}. Elles suivent tes zones ci-dessus.</p>
              </div>
            )}
            <p className="text-xs text-slate-400">Envoyées à intervals.icu pour tes séances. Pour les écrans de ta montre, recopie-les une fois dans Garmin Connect (ou l&apos;app de ta montre).</p>
            <button onClick={enregistrerZones} className="w-full rounded-xl bg-blue-600 py-2.5 font-bold text-white">Enregistrer mes zones</button>
          </section>
        )}

        <section className={carte}>
          <h2 className="flex items-center gap-2 font-bold text-slate-800"><Watch size={20} className="text-cyan-600" /> Connexions</h2>
          {/* Strava, la montre et le connecteur IA au même endroit, comme dans l'app. */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <p className="font-semibold text-slate-700">{moi?.strava_athlete_id ? "Strava connecté" : "Strava"}</p>
              <p className="text-sm text-slate-500">{moi?.strava_athlete_id ? "Synchro automatique de tes activités" : "Pour l'analyse détaillée de tes séances"}</p>
            </div>
            {moi?.strava_athlete_id
              ? <button onClick={deconnecterStrava} className="text-sm font-bold text-rose-600 hover:underline">Déconnecter</button>
              : <button onClick={connecterStrava} className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-bold text-white">Connecter Strava</button>}
          </div>
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <p className="font-semibold text-slate-700">{moi?.suunto_relie_le ? "Ta Suunto est reliée" : "Montre Suunto"}</p>
              <p className="text-sm text-slate-500">{moi?.suunto_relie_le ? "Tes sorties et tes nuits arrivent toutes seules" : "Tes sorties et tes nuits, en direct de ta montre"}</p>
            </div>
            {moi?.suunto_relie_le
              ? <button onClick={delierSuunto} className="text-sm font-bold text-rose-600 hover:underline">Délier</button>
              : <button onClick={relierSuunto} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white">Relier ma Suunto</button>}
          </div>
          {icu ? (
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-700">intervals.icu connecté</p>
                <p className="text-sm text-slate-500">Tes séances peuvent partir vers ta montre, et ta montre enrichit ton suivi.</p>
              </div>
              <button disabled={occupe} onClick={async () => (await confirmer("Débrancher intervals.icu ?", ["Tes séances ne partiront plus vers ta montre."], "Débrancher", "danger", "rose")) && brancher(null)}
                className="text-sm font-bold text-rose-600 hover:underline">Débrancher</button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-slate-600">
                intervals.icu relaie tes séances vers Garmin, COROS, Suunto, Wahoo ou Zwift, et rapporte à l&apos;app ce que mesure ta montre (dynamique de course, VFC, sommeil).
              </p>
              <a href="https://intervals.icu/settings" target="_blank" rel="noreferrer" className="text-sm font-semibold text-blue-600 hover:underline">Ouvrir mes réglages intervals.icu</a>
              <ol className="list-decimal pl-5 text-sm text-slate-600 space-y-0.5">
                <li>Crée ton compte intervals.icu (gratuit) et relie-y ta montre.</li>
                <li>Ouvre tes réglages et descends jusqu&apos;à « Developer Settings ».</li>
                <li>Copie la clé (« API Key ») et colle-la ici.</li>
              </ol>
              <div className="flex gap-2">
                <input type="password" value={cle} onChange={(e) => setCle(e.target.value)} placeholder="Clé API"
                  className="flex-1 rounded-lg border border-slate-200 p-2 text-sm outline-none focus:ring-2 focus:ring-blue-200" />
                <button disabled={occupe || !cle.trim()} onClick={() => brancher(cle.trim())}
                  className="px-4 rounded-lg bg-blue-600 text-white text-sm font-bold disabled:opacity-50">{occupe ? "…" : "Valider"}</button>
              </div>
            </div>
          )}
        </section>

        {moi && !coache && (
          <section className={carte}>
            <h2 className="flex items-center gap-2 font-bold text-slate-800"><UserCircleGear size={20} className="text-blue-600" /> Rejoindre un coach</h2>
            <div className="flex gap-2">
              <input value={codeCoach} onChange={(e) => setCodeCoach(e.target.value)} placeholder="Son code" className="flex-1 min-w-0 rounded-lg border border-slate-200 p-2 text-sm" />
              <button disabled={codeCoach.trim().length < 5} onClick={rejoindreCoach} className="px-4 rounded-lg bg-slate-900 text-white text-sm font-bold disabled:opacity-40">Rejoindre</button>
            </div>
          </section>
        )}

        {moi && (
          <section className={carte}>
            <h2 className="flex items-center gap-2 font-bold text-slate-800"><Heart size={20} className="text-rose-500" /> Mon duo</h2>
            {moi.partner_id ? (
              <button onClick={quitterDuo} className="text-sm font-bold text-rose-600 hover:underline">Quitter mon duo</button>
            ) : (
              <>
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Ton code : <b className="text-blue-600">{moi.duo_code ?? "aucun"}</b></span>
                  {!moi.duo_code && <button onClick={codeDuoNeuf} className="font-bold text-blue-600 hover:underline">Créer mon code</button>}
                </div>
                <div className="flex gap-2">
                  <input value={codeDuo} onChange={(e) => setCodeDuo(e.target.value)} placeholder="Son code" className="flex-1 min-w-0 rounded-lg border border-slate-200 p-2 text-sm" />
                  <button disabled={!codeDuo.trim()} onClick={lierDuo} className="px-4 rounded-lg bg-slate-900 text-white text-sm font-bold disabled:opacity-40">Relier</button>
                </div>
              </>
            )}
          </section>
        )}

        {coache && icu && moi && (
          <section className={carte}>
            <h2 className="flex items-center gap-2 font-bold text-slate-800"><UserCircleGear size={20} className="text-blue-600" /> Mon coach</h2>
            <label className="flex items-center justify-between gap-4">
              <span>
                <span className="block font-semibold text-slate-700">Partager mon état avec mon coach</span>
                <span className="block text-sm text-slate-500">Il voit le niveau (habituel, à surveiller, écart) et une phrase. Jamais tes chiffres de santé : VFC, FC de repos, sommeil.</span>
              </span>
              <input type="checkbox" checked={moi.partage_etat_coach !== false} onChange={(e) => basculerPartage(e.target.checked)} className="h-5 w-5 accent-blue-600" />
            </label>
          </section>
        )}

        <section className={carte}>
          <h2 className="flex items-center gap-2 font-bold text-slate-800"><Robot size={20} className="text-violet-600" /> Connecter une IA</h2>
          <p className="text-sm text-slate-600">
            Un lien personnel à coller dans Claude (Réglages → Connecteurs) : ton assistant lit ton planning et ton suivi, avec exactement tes droits dans l&apos;app. Il peut aussi traduire tes séances pour ta montre.
          </p>
          {lienFrais && (
            <div className="rounded-xl bg-violet-50 border border-violet-200 p-3 space-y-2">
              <p className="text-sm font-bold text-violet-800">Ton lien — copie-le maintenant, il ne sera plus affiché</p>
              <code className="block break-all text-xs text-slate-700">{lienFrais}</code>
              <button onClick={() => { navigator.clipboard.writeText(lienFrais); setCopie(true); setTimeout(() => setCopie(false), 2500); }}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold text-white ${copie ? "bg-emerald-600" : "bg-violet-600 hover:bg-violet-700"}`}>
                {copie ? "✓ Lien copié" : "Copier le lien"}
              </button>
              {copie && <p className="text-xs text-slate-600">Colle-le dans Claude : Paramètres › Connecteurs › Ajouter un connecteur personnalisé.</p>}
            </div>
          )}
          {mcp && !lienFrais && <p className="text-sm text-slate-500">Un lien est actif{mcp.last_used_at ? `, dernière utilisation le ${new Date(mcp.last_used_at).toLocaleDateString("fr-FR")}` : ""}.</p>}
          <div className="flex gap-3">
            <button disabled={occupe} onClick={genererLien} className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-bold disabled:opacity-50">
              {mcp ? "Régénérer un lien" : "Générer un lien"}
            </button>
            {mcp && <button disabled={occupe} onClick={revoquer} className="text-sm font-bold text-rose-600 hover:underline">Révoquer</button>}
          </div>
        </section>
      </div>
      {moi && <button onClick={supprimerCompte} className="text-sm font-bold text-slate-400 hover:text-rose-600">Supprimer mon compte</button>}

      {dialogue && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" onClick={() => repondre(null)}>
          <div className="absolute inset-0 bg-slate-900/55" />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-3 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-extrabold text-slate-800">{dialogue.titre}</h3>
            {dialogue.texte.map((t) => <p key={t} className="text-sm text-slate-600 leading-relaxed">{t}</p>)}
            <div className="flex gap-3 pt-2">
              {dialogue.boutons.map((b) => (
                <button key={b.valeur} onClick={() => repondre(b.valeur)}
                  className={`flex-1 py-2.5 rounded-xl font-bold ${b.genre === "annuler" ? "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    : b.genre === "danger" ? "bg-rose-600 text-white hover:bg-rose-700" : "bg-violet-600 text-white hover:bg-violet-700"}`}>
                  {b.texte}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return <Reglages />;
}
