"use client";
// La carte de la souplesse (19/12/2026), copie de l'app : les zones assouplies de la
// semaine (séances Mobilité faites), foncées à 10 min, la dose utile par semaine.
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { ZONES, NOM_ZONE, type ScoreMuscles, type Zone } from "./muscles";
import { niveauSouplesse, souplesseDe } from "./mobilite";
import CarteMuscles from "./CarteMuscles";

type Etape = { type?: string | null; label?: string | null; duration?: number | null; secondes?: number | null };

/** Les étapes faites d'une séance : le chrono enregistré, sinon le chrono prévu. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function etapesFaites(s: { chrono?: any; timer_sequence?: any }): Etape[] {
  const faites = s?.chrono?.etapes;
  if (Array.isArray(faites) && faites.length) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return faites.map((e: any) => ({ type: "work", label: e.label, secondes: Math.max(0, ((Number(e.fin) || 0) - (Number(e.debut) || 0)) / 1000) }));
  }
  return Array.isArray(s?.timer_sequence) ? s.timer_sequence : [];
}

const lundi = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
const plus6 = (j: string) => { const d = new Date(`${j}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 6); return d.toISOString().slice(0, 10); };

export default function CarteSouplesse({ userId, date }: { userId?: string | null; date: string }) {
  const [semaine, setSemaine] = useState<Etape[]>([]);
  useEffect(() => {
    if (!userId || !date) return;
    let vivant = true;
    const l = lundi(date);
    supabase.from("sessions").select("id, chrono, timer_sequence").eq("user_id", userId).eq("sport", "Mobilité").eq("status", "valide")
      .gte("date", l).lte("date", plus6(l))
      .then(({ data }) => { if (vivant) setSemaine((data ?? []).flatMap((s) => etapesFaites(s))); });
    return () => { vivant = false; };
  }, [userId, date]);
  const souplesse = useMemo(() => {
    const sec = souplesseDe(semaine) as Partial<Record<Zone, number>>;
    const niveaux = Object.fromEntries(ZONES.map((z) => [z, niveauSouplesse(sec[z] ?? 0)])) as Record<Zone, 0 | 1 | 2 | 3 | 4>;
    const tri = ZONES.filter((z) => (sec[z] ?? 0) >= 30).sort((a, b) => (sec[b] ?? 0) - (sec[a] ?? 0)).slice(0, 4);
    const phrase = tri.map((z, i) => `${i ? NOM_ZONE[z].toLowerCase() : NOM_ZONE[z]} ${Math.round((sec[z] ?? 0) / 60)}'`).join(", ");
    return { niveaux, titre: "La souplesse de la semaine", phrase: phrase ? `${phrase}.` : "", legende: "foncé = 10 min dans la semaine" };
  }, [semaine]);
  const vide = useMemo(() => Object.fromEntries(ZONES.map((z) => [z, 0])) as ScoreMuscles, []);
  return <CarteMuscles score={vide} userId={userId} souplesse={souplesse} />;
}
