"use client";
// Petit test de souplesse (19/12/2026), pendant de components/coach/SouplesseCoach.tsx
// de l'app : la table `souplesse_tests`, remplie depuis l'écran Mobilité de l'app.
// Lecture seule. Rien à afficher : le bloc disparaît.
import { useEffect, useState } from "react";
import dayjs from "dayjs";
import "dayjs/locale/fr";
import { supabase } from "@/lib/supabaseClient";

type Test = { jour: string; cheville_g: number | null; cheville_d: number | null; rotation_g: number | null; rotation_d: number | null };
const ROTATION = ["", "à peine", "à moitié", "presque", "au plafond"];
const cm = (v: number | null) => (v == null ? "–" : String(Number(v)).replace(".", ","));
const rot = (v: number | null) => (v ? ROTATION[v] : "–");

export default function SouplesseTests({ userId, titre = "Petit test de souplesse" }: { userId: string | undefined; titre?: string }) {
  const [tests, setTests] = useState<Test[]>([]);
  useEffect(() => {
    if (!userId) return;
    let vivant = true;
    supabase.from("souplesse_tests").select("jour, cheville_g, cheville_d, rotation_g, rotation_d").eq("user_id", userId)
      .order("jour", { ascending: false }).limit(3)
      .then(({ data, error }) => { if (vivant) setTests(error || !data ? [] : (data as Test[])); }, () => { if (vivant) setTests([]); });
    return () => { vivant = false; };
  }, [userId]);
  if (!tests.length) return null;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm">
      <b className="text-slate-800">{titre}</b>
      <ul className="mt-1 space-y-0.5">
        {tests.map((t) => (
          <li key={t.jour} className="flex items-baseline gap-2 font-semibold text-slate-600">
            <span className="w-14 text-xs text-slate-400">{dayjs(t.jour).locale("fr").format("D MMM")}</span>
            <span className="flex-1 min-w-0">Genou au mur {cm(t.cheville_g)} / {cm(t.cheville_d)} cm · rotation {rot(t.rotation_g)} / {rot(t.rotation_d)}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs font-semibold text-slate-400">gauche / droite</p>
    </section>
  );
}
