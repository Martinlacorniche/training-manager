"use client";
// Juste un lien vers la météo du corps, les jours d'orage (24/12/2026). Pendant web de
// App-Coach/components/accueil/AlerteForme.tsx. Lu par l'athlète seul. Sinon, rien.
import { useEffect, useState } from "react";
import Link from "next/link";
import { CaretRight, CloudLightning } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabaseClient";

export default function AlerteForme({ userId }: { userId: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let vivant = true;
    supabase.from("etats_athlete").select("niveau").eq("user_id", userId).eq("jour", new Date().toLocaleDateString("sv-SE"))
      .eq("domaine", "global").maybeSingle()
      .then(({ data, error }) => { if (vivant && !error) setVisible(data?.niveau === "ecart"); });
    return () => { vivant = false; };
  }, [userId]);
  if (!visible) return null;
  return (
    <Link href="/progres" className="mb-3 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-rose-600/10 px-3.5 text-sm font-extrabold text-rose-700 hover:bg-rose-600/15">
      <CloudLightning size={18} weight="bold" />Alerte forme<CaretRight size={14} weight="bold" />
    </Link>
  );
}
