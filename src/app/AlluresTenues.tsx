"use client";
import { useMemo } from "react";
import { alluresTenues, mmss, type Tour } from "./allures-tenues";

// Allures tenues (19/12/2026), copie de l'app : une phrase et une pastille par bloc qui a une allure écrite.
export default function AlluresTenues({ workoutText, tours, t, v }: {
  workoutText?: string | null; tours?: Tour[] | null; t?: number[] | null; v?: number[] | null;
}) {
  const r = useMemo(() => alluresTenues({ workoutText, tours, t, v }), [workoutText, tours, t, v]);
  if (!r) return null;
  const ok = r.vite === 0 && r.lent === 0;
  return (
    <div className="mt-3 space-y-2">
      <p className={`text-sm font-extrabold ${ok ? "text-green-800" : "text-amber-800"}`}>{r.phrase}</p>
      <div className="flex flex-wrap gap-1.5">
        {r.blocs.map((b, i) => b.fait == null ? null : (
          <span key={i} className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${b.verdict === "oui" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{mmss(b.fait)}</span>
        ))}
      </div>
    </div>
  );
}
