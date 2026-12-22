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

/** « 45 s », « 1'30 ». */
export const tempsTenu = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}'${s % 60 ? String(s % 60).padStart(2, "0") : ""}` : `${s} s`);

/** Ce que la page montre en haut (22/12/2026) : une phrase, le temps tenu par exercice, les chiffres des vignettes. */
export function resumeChrono(b: BilanChrono, chrono: any): { titre: string; minutes: number | null; effortS: number; tenus: number[]; fcMoy: number | null; fc: number[] | null } {
  const etapes: any[] = Array.isArray(chrono?.etapes) ? chrono.etapes : [];
  const tenus = etapes.map((e) => Math.max(0, Math.round((Number(e.fin) - Number(e.debut)) / 1000) || 0));
  const s = (n: number) => (n > 1 ? "s" : "");
  const complets = b.tours.filter((r) => r.length && r.every(Boolean)).length, tout = !!b.dose && b.dose.faites >= b.dose.prevues;
  const titre = !b.dose ? `${etapes.length} exercice${s(etapes.length)}`
    : b.tours.length > 1 && complets > 0 ? `${complets} tour${s(complets)} sur ${b.tours.length}${tout ? ", tout est fait" : ""}`
    : `${b.dose.faites} exercice${s(b.dose.faites)} sur ${b.dose.prevues}${tout ? ", tout est fait" : ""}`;
  return {
    titre, tenus, effortS: tenus.reduce((a, x) => a + x, 0),
    minutes: chrono?.debut > 0 && chrono?.fin > chrono?.debut ? Math.max(1, Math.round((chrono.fin - chrono.debut) / 60000)) : null,
    fcMoy: chrono?.fcMoy > 0 ? Math.round(chrono.fcMoy) : null,
    fc: Array.isArray(chrono?.fc) ? chrono.fc.map((x: any) => Number(x) || 0) : null,
  };
}

/** Le temps tenu d'un exercice, celui du milieu quand il change d'un tour à l'autre. */
export const tenuMilieu = (l: LigneChrono) => [...l.tenus].sort((a, b) => a - b)[Math.floor(l.tenus.length / 2)] ?? 0;

/** Un exercice fait à gauche puis à droite = une seule case, « chaque côté ». */
export function reunirCotes(lignes: LigneChrono[]): (LigneChrono & { cotes: boolean })[] {
  const sans = (t: string) => t.replace(/\s*\b(GAUCHE|DROITE?)\b/i, "").replace(/\s+/g, " ").trim();
  const out: (LigneChrono & { cotes: boolean })[] = [];
  for (const l of lignes) {
    const nom = sans(l.label), deja = out.find((x) => cle(x.label) === cle(nom) && x.label !== l.label);
    const paire = lignes.some((x) => x !== l && cle(sans(x.label)) === cle(nom)) && cle(nom) !== cle(l.label);
    if (paire && deja) {   // le côté le moins fait compte : un tour vaut quand les deux côtés y sont passés
      deja.prevues = Math.max(deja.prevues, l.prevues); deja.faites = Math.min(deja.faites, l.faites);
      if (l.tenus.length < deja.tenus.length) deja.tenus = l.tenus;
    } else out.push({ ...l, label: paire ? nom : l.label, cotes: paire });
  }
  return out;
}
