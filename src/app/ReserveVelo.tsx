"use client";
// La réserve à vélo hors du home-trainer : le bilan d'une sortie (analyse) et son évolution (progrès).
// Pendant de l'app : app/session/[id].tsx et components/SuiviProgres.tsx.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { cpCroyable, phraseBilan, rejouer, type Bilan } from "./home-trainer/ht/reserve";
import { JaugeReserve } from "./home-trainer/ReserveVue";

export function BilanReserve({ userId, ftp, t, watts, coach }: { userId: string; ftp: number | null; t: number[]; watts: number[]; coach: boolean }) {
  const [b, setB] = useState<Bilan | null>(null);
  useEffect(() => {
    let vivant = true;
    (async () => {
      const [{ data: vc }, { data: pp }] = await Promise.all([
        supabase.from("vitesse_critique").select("cs, d_prime, reserve_j").eq("user_id", userId).eq("sport", "velo").order("jour", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("profil_physique").select("poids_kg").eq("user_id", userId).maybeSingle(),
      ]);
      if (!vivant) return;
      setB(vc?.cs && cpCroyable(Number(vc.cs), ftp) ? rejouer(t, watts, { cp: Number(vc.cs), w0: Number(vc.reserve_j ?? vc.d_prime), kg: Number(pp?.poids_kg) || 72 }) : null);
    })();
    return () => { vivant = false; };
  }, [userId, ftp, t, watts]);
  if (!b) return null;
  return <JaugeReserve reste={b.mini} couleur="#7c3aed" texte={coach ? `Réserve au plus bas : ${Math.round(b.mini * 100)} %${b.vidages ? `, vidée ${b.vidages} fois` : ""}` : phraseBilan(b)} />;
}

export function EvolutionReserve({ userId, soi }: { userId: string; soi: boolean }) {
  const [r, setR] = useState<{ cs: number; j: number; avant: { j: number; mois: number } | null } | null>(null);
  useEffect(() => {
    supabase.from("vitesse_critique").select("jour, cs, reserve_j").eq("user_id", userId).eq("sport", "velo").not("reserve_j", "is", null)
      .gte("jour", new Date(Date.now() - 125 * 86_400_000).toISOString().slice(0, 10)).order("jour")
      .then(({ data }) => {
        const der = data?.at(-1), pre = data?.[0];
        if (!der || !pre) { setR(null); return; }
        const mois = Math.round((Date.parse(der.jour) - Date.parse(pre.jour)) / (30.4 * 86_400_000));
        setR({ cs: Number(der.cs), j: Number(der.reserve_j), avant: mois >= 1 ? { j: Number(pre.reserve_j), mois } : null });
      });
  }, [userId]);
  if (!r || r.cs <= 80) return null;
  const w = Math.round((r.cs * 1.25) / 5) * 5, s = Math.round(r.j / (w - r.cs) / 5) * 5;
  // Sous 15 % d'écart, c'est du bruit.
  const ecart = r.avant ? Math.round((r.j / r.avant.j - 1) * 100) : null;
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
      <h2 className="font-bold text-slate-800">{soi ? "Ma réserve à vélo" : "Sa réserve à vélo"}</h2>
      <p className="text-2xl font-extrabold text-slate-800">{w} W pendant {Math.floor(s / 60)} min {String(s % 60).padStart(2, "0")}</p>
      {ecart != null && r.avant && (
        <p className={`text-sm font-bold ${ecart >= 15 ? "text-emerald-700" : ecart <= -15 ? "text-orange-600" : "text-slate-500"}`}>
          {ecart >= 15 ? `Elle a grandi de ${ecart} %` : ecart <= -15 ? `Elle a baissé de ${-ecart} %` : "Stable"} en {r.avant.mois} mois
        </p>
      )}
    </section>
  );
}
