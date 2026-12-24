"use client";
// « Mon cap » (24/12/2026) : la seule ligne du dossier montrée à l'athlète. Pendant web de
// App-Coach/components/MonCap.tsx. Privé : la base ne la rend qu'à lui. Sans dossier, rien.
import { useEffect, useState } from "react";
import { Compass } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";

export function MonCap({ userId }: { userId: string }) {
  const [phrase, setPhrase] = useState<string | null>(null);
  useEffect(() => {
    let vivant = true;
    supabase.from("dossiers").select("phrase").eq("user_id", userId).order("cree_le", { ascending: false }).limit(1)
      .then(({ data }) => { if (vivant) setPhrase(data?.[0]?.phrase ?? null); });
    return () => { vivant = false; };
  }, [userId]);
  if (!phrase) return null;
  return (
    <section className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5">
      <Compass size={28} className="shrink-0 text-blue-600" />
      <div>
        <h2 className="text-sm font-bold text-slate-500">Mon cap</h2>
        <p className="text-lg font-extrabold text-slate-900">{phrase}</p>
      </div>
    </section>
  );
}
