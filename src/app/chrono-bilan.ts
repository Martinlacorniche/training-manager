// ─────────────────────────────────────────────────────────────────────────
// Le bilan d'une séance chrono (renfo, gainage), sur le modèle de « La dose du jour »
// de la salle (15/12/2026) : ce qui était prévu (sessions.timer_sequence, étapes
// « work ») contre ce qui a été fait (sessions.chrono.etapes), tour par tour et
// exercice par exercice, avec le temps tenu. Pur : ni écran, ni réseau.
// Copie identique de l'app (App-Coach lib/chrono-bilan.ts).
// ─────────────────────────────────────────────────────────────────────────

type EtapePrevue = { type?: string; label?: string; duration?: number; round?: number };
type EtapeFaite = { label?: string; debut?: number; fin?: number };

export type LigneChrono = {
  label: string;
  prevues: number;
  faites: number;
  /** Le temps tenu à chaque fois (s), dans l'ordre. */
  tenus: number[];
  /** Le temps prévu par passage (s), s'il est fixe. */
  prevuS: number | null;
};
export type BilanChrono = {
  lignes: LigneChrono[];
  /** Un carré par exercice prévu, rangé par tour ; plein s'il a été fait. */
  tours: boolean[][];
  dose: { faites: number; prevues: number; verdict: string; detail: string } | null;
};

const cle = (s: string) => s.trim().toUpperCase();

export function bilanChrono(sequence: unknown, etapes: unknown): BilanChrono {
  const prevu = (Array.isArray(sequence) ? sequence : []).filter((e: EtapePrevue) => e && e.type === "work" && e.label) as EtapePrevue[];
  const fait = (Array.isArray(etapes) ? etapes : []).filter((e: EtapeFaite) => e && e.label) as EtapeFaite[];
  const lignes: LigneChrono[] = [];
  const ligne = (label: string) => {
    let l = lignes.find((x) => cle(x.label) === cle(label));
    if (!l) { l = { label, prevues: 0, faites: 0, tenus: [], prevuS: null }; lignes.push(l); }
    return l;
  };
  for (const e of prevu) {
    const l = ligne(e.label!);
    l.prevues++;
    const d = Number(e.duration) || null;
    l.prevuS = l.prevues === 1 ? d : l.prevuS === d ? d : null;
  }
  for (const e of fait) {
    const l = ligne(e.label!);
    l.tenus.push(Math.max(0, Math.round(((e.fin ?? 0) - (e.debut ?? 0)) / 1000)));
  }
  for (const l of lignes) l.faites = l.prevues ? Math.min(l.prevues, l.tenus.length) : l.tenus.length;

  // Les tours : la k-ième fois qu'un exercice est prévu est faite s'il a été fait au moins k fois.
  const vus: Record<string, number> = {};
  const tours: boolean[][] = [];
  for (const e of prevu) {
    const c = cle(e.label!);
    vus[c] = (vus[c] ?? 0) + 1;
    const r = Math.max(1, Number(e.round) || 1) - 1;
    (tours[r] ??= []).push((lignes.find((x) => cle(x.label) === c)?.tenus.length ?? 0) >= vus[c]);
  }
  const t = tours.filter(Boolean);

  let dose: BilanChrono["dose"] = null;
  if (prevu.length) {
    const prevues = prevu.length;
    const faites = lignes.reduce((a, l) => a + (l.prevues ? l.faites : 0), 0);
    const verdict = faites >= prevues ? "Toute la dose est faite"
      : faites / prevues >= 0.6 ? "Le gros est fait"
      : faites > 0 ? "Une partie est faite" : "Pas encore commencé";
    const complets = t.filter((r) => r.length && r.every(Boolean)).length;
    const detail = t.length > 1 ? `${complets} tour${complets > 1 ? "s" : ""} complet${complets > 1 ? "s" : ""} sur ${t.length}.`
      : faites >= prevues ? "Chaque exercice est fait." : "Des exercices manquent.";
    dose = { faites, prevues, verdict, detail };
  }
  return { lignes, tours: t, dose };
}
