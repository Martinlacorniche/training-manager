"use client";
// La réserve à vélo hors du home-trainer : le bilan d'une sortie (analyse) et son évolution (progrès).
// Pendant de l'app : app/session/[id].tsx et components/SuiviProgres.tsx.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { cpCroyable, facteurChaleur, phraseBilan, rejouer, type Bilan } from "./home-trainer/ht/reserve";
import { troisChiffres, type Chiffre } from "./home-trainer/ht/resistance";
import { JaugeReserve } from "./home-trainer/ReserveVue";

export function BilanReserve({ sessionId, userId, ftp, t, watts, coach }: { sessionId: string; userId: string; ftp: number | null; t: number[]; watts: number[]; coach: boolean }) {
  const [b, setB] = useState<Bilan | null>(null);
  useEffect(() => {
    let vivant = true;
    (async () => {
      const [{ data: vc }, { data: pp }, { data: ch }] = await Promise.all([
        supabase.from("vitesse_critique").select("cs, d_prime, reserve_j").eq("user_id", userId).eq("sport", "velo").order("jour", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("profil_physique").select("poids_kg").eq("user_id", userId).maybeSingle(),
        // La chaleur de cette sortie (jamais sur home-trainer).
        supabase.from("activites").select("type_source, activite_analyse(wbgt_moy, acclimatation)").eq("session_id", sessionId).order("duree_s", { ascending: false }).limit(1),
      ]);
      if (!vivant) return;
      type An = { wbgt_moy: number | null; acclimatation: number | null };
      const act = ch?.[0] as unknown as { type_source: string | null; activite_analyse: An | An[] | null } | undefined;
      const an = Array.isArray(act?.activite_analyse) ? act.activite_analyse[0] : act?.activite_analyse;
      const chaud = /virtual/i.test(act?.type_source ?? "") ? 1 : facteurChaleur(an?.wbgt_moy, an?.acclimatation);
      setB(vc?.cs && cpCroyable(Number(vc.cs), ftp) ? rejouer(t, watts, { cp: Number(vc.cs) * chaud, w0: Number(vc.reserve_j ?? vc.d_prime), kg: Number(pp?.poids_kg) || 72 }) : null);
    })();
    return () => { vivant = false; };
  }, [sessionId, userId, ftp, t, watts]);
  if (!b) return null;
  return <JaugeReserve reste={b.mini} couleur="#7c3aed" texte={coach ? `Réserve au plus bas : ${Math.round(b.mini * 100)} %${b.vidages ? `, vidée ${b.vidages} fois` : ""}` : phraseBilan(b)} />;
}

/** Croisière, réserve et résistance à vélo : même carte que l'app. */
export function MonVelo({ userId, soi }: { userId: string; soi: boolean }) {
  const [l, setL] = useState<Chiffre[]>([]);
  useEffect(() => {
    let vivant = true;
    Promise.all([
      supabase.from("vitesse_critique").select("jour, cs, reserve_j, erreur_pct").eq("user_id", userId).eq("sport", "velo").not("reserve_j", "is", null)
        .gte("jour", new Date(Date.now() - 125 * 86_400_000).toISOString().slice(0, 10)).order("jour"),
      supabase.from("resistance_velo").select("derive").eq("user_id", userId).eq("milieu", "dehors").eq("valide", true).order("jour"),
    ]).then(([{ data: rs }, { data: rv }]) => { if (vivant) setL(troisChiffres(rs ?? [], (rv ?? []).map((x) => Number(x.derive)), soi)); });
    return () => { vivant = false; };
  }, [userId, soi]);
  if (!l.length) return null;
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4">
      <h2 className="font-bold text-slate-800">{soi ? "Mon vélo" : "Son vélo"}</h2>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        {l.map((c) => (
          <div key={c.nom}>
            <p className="text-sm font-bold text-slate-500">{c.nom}</p>
            <p className="text-xl font-extrabold text-slate-800">{c.valeur}</p>
            {c.suite && <p className={`text-sm font-bold ${c.ton > 0 ? "text-emerald-700" : c.ton < 0 ? "text-orange-600" : "text-slate-500"}`}>{c.suite}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
