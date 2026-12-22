// Fichier partagé app ↔ site : copie de App-Coach/lib/superposition.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// Superposition « prévu / fait » (09/12/2026) : le dessin de la séance prévue
// (blocs de dessin-seance.ts) et la vraie courbe de puissance (et du cœur)
// sur le même axe du temps, pour voir d'un coup d'œil si chaque bloc a été
// fait. Fonction pure, sans IA ; le dessin (SVG) est fait par l'écran.
// Fichier partagé app ↔ site : Site-Coach/src/app/superposition.ts en est
// la copie — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
import { lireDessin, type Niveau } from "./dessin-seance";
import { blocsPuissance, type BlocsSeance } from "./blocs-seance";

// Mêmes hauteurs que le dessin (components/seance/DessinSeance.tsx) quand une
// étape n'a pas de pourcentage ; hauteurDe (dessin-seance.ts) à l'envers :
// hauteur 0,2 → 50 % de la FTP, 1 → 130 %.
const HAUTEUR: Record<Niveau, number> = { tranquille: 0.36, moyen: 0.62, vite: 1 };
const pctDeHauteur = (h: number) => 50 + (h - 0.2) * 100;

export type BlocPrevu = {
  debut: number; fin: number;     // secondes depuis le départ
  de: number; a: number;          // hauteur au début et à la fin (une rampe monte) — en watts, ou 0-1 en « relatif »
  niveau: Niveau;
  fait: number | null;            // puissance moyenne réellement tenue sur le bloc (W)
};

export type Superposition = {
  duree: number;                  // longueur de l'axe : le plus long du prévu et du fait
  dureePrevue: number;
  dureeFaite: number;
  unite: "W" | "relatif";         // relatif : ni watts ni FTP, le dessin ne donne que la forme
  formeSeule: boolean;            // vrai si les blocs ne sont qu'une forme (pas de FTP pour les placer en watts)
  haut: number;                   // haut de l'axe (même unité que les blocs)
  blocs: BlocPrevu[];
  efforts: BlocsSeance["blocs"];  // les blocs jugés (watts) ; le prévu est calé dessus
  puissance: [number, number][] | null;  // [s, W], lissée
  cardio: [number, number][] | null;     // [s, bpm], lissé
  fcBas: number; fcHaut: number;
  ftp: number | null;
};

/** Moyenne glissante centrée, sur une fenêtre en secondes (les points ne sont pas forcément à 1 s). */
export function lisser(t: number[], v: number[], fenetre: number): number[] {
  const n = Math.min(t.length, v.length);
  const out: number[] = new Array(n);
  let a = 0, b = 0, somme = 0, nb = 0;
  for (let i = 0; i < n; i++) {
    while (b < n && t[b] <= t[i] + fenetre / 2) { if (Number.isFinite(v[b])) { somme += v[b]; nb++; } b++; }
    while (a < b && t[a] < t[i] - fenetre / 2) { if (Number.isFinite(v[a])) { somme -= v[a]; nb--; } a++; }
    out[i] = nb ? somme / nb : v[i];
  }
  return out;
}

const arrondiHaut = (x: number, pas: number) => Math.ceil(x / pas) * pas;

export function superposer({ workoutText, ftp, t, watts, hr, fenetre = 30 }: {
  workoutText?: string | null; ftp?: number | null;
  t?: number[] | null; watts?: number[] | null; hr?: number[] | null;
  fenetre?: number;               // lissage de la puissance, en secondes
}): Superposition | null {
  const f = ftp && ftp > 0 ? ftp : null;
  const parties = lireDessin(workoutText, f);
  // 1. Le prévu, étape par étape, sur l'axe du temps.
  type Etape = { secondes: number; niveau: Niveau; pct: [number, number] | null; watts: [number, number] | null; hauteur: number };
  const etapes: Etape[] = [];
  for (const p of parties) for (let r = 0; r < p.repetitions; r++) for (const e of p.etapes) {
    etapes.push({ secondes: e.secondes, niveau: e.niveau, pct: e.pct, watts: e.watts, hauteur: e.hauteur ?? HAUTEUR[e.niveau] });
  }
  const dureePrevue = etapes.reduce((s, e) => s + e.secondes, 0);

  // 2. Le fait : temps écoulé depuis le premier point.
  const temps = t && t.length ? t.map((x) => x - t[0]) : null;
  const aW = !!temps && !!watts && watts.length >= 3 && watts.some((x) => x > 0);
  const aFc = !!temps && !!hr && hr.filter((x) => x > 0).length >= 3;
  if (!etapes.length && !aW && !aFc) return null;
  const dureeFaite = temps && (aW || aFc) ? temps[temps.length - 1] : 0;

  const puissance: [number, number][] | null = aW
    ? lisser(temps!, watts!, fenetre).map((w, i) => [temps![i], Math.max(0, Math.round(w))] as [number, number])
    : null;
  let cardio: [number, number][] | null = null, fcBas = 0, fcHaut = 1;
  if (aFc) {
    const tt: number[] = [], vv: number[] = [];
    hr!.forEach((b, i) => { if (b > 0 && i < temps!.length) { tt.push(temps![i]); vv.push(b); } });
    cardio = lisser(tt, vv, Math.min(fenetre, 20)).map((b, i) => [tt[i], Math.round(b)] as [number, number]);
    const bas = Math.min(...vv), hautFc = Math.max(...vv);
    fcBas = Math.floor((bas - 5) / 10) * 10;
    fcHaut = Math.max(fcBas + 30, Math.ceil((hautFc + 5) / 10) * 10);
  }

  // 3. L'unité : des watts dès qu'on en a (FTP, ou watts écrits dans la séance, ou capteur).
  const unite: Superposition["unite"] = aW || f || (etapes.length && etapes.every((e) => e.watts)) ? "W" : "relatif";
  const maxP = puissance ? Math.max(...puissance.map((x) => x[1])) : 0;
  // Sans FTP mais avec un capteur : la hauteur 1 (130 % de FTP) calée sous la puissance max, forme seulement.
  const ref130 = maxP > 0 ? maxP * 0.85 : 0;
  let formeSeule = false;
  const valeur = (e: Etape, bout: 0 | 1): number => {
    if (unite === "relatif") return e.hauteur;
    if (e.pct && f) return (e.pct[bout] * f) / 100;
    if (e.watts) return e.watts[bout];
    if (f) return (pctDeHauteur(e.hauteur) * f) / 100;
    formeSeule = true;
    return e.hauteur * ref130;
  };
  // Le prévu se cale sur les blocs retrouvés dans la sortie : un échauffement plus court ne décale plus tout.
  const efforts = aW ? blocsPuissance({ workoutText, ftp: f, t, watts, hr })?.blocs ?? [] : [];
  const reperes: [number, number][] = [[0, 0]];
  for (const b of efforts) if (b.debut != null) reperes.push([b.prevuDebut, b.debut], [b.prevuFin, Math.max(b.debut + 1, b.fin!)]);
  const caler = (p: number): number => {
    let i = reperes.length - 1;
    while (i > 0 && reperes[i][0] > p) i--;
    const [p0, r0] = reperes[i], suivant = reperes[i + 1];
    return suivant && suivant[0] > p0 ? r0 + ((p - p0) * (suivant[1] - r0)) / (suivant[0] - p0) : r0 + p - p0;
  };
  let x = 0;
  const blocs: BlocPrevu[] = etapes.map((e) => {
    const debut = caler(x), fin = caler(x + e.secondes);
    x += e.secondes;
    let fait: number | null = null;
    if (aW) {
      // Le début du bloc ne compte pas : la puissance met quelques secondes à monter.
      const d0 = debut + Math.min(15, e.secondes * 0.1);
      let s = 0, n = 0;
      temps!.forEach((tt, i) => { if (tt >= d0 && tt < fin && i < watts!.length) { s += watts![i]; n++; } });
      fait = n ? Math.round(s / n) : null;
    }
    return { debut, fin, de: valeur(e, 0), a: valeur(e, 1), niveau: e.niveau, fait };
  });
  if (unite === "W" && !f && etapes.length && !etapes.every((e) => e.watts)) formeSeule = true;

  const maxBloc = Math.max(0, ...blocs.map((b) => Math.max(b.de, b.a)));
  const haut = unite === "relatif" ? 1.1 : arrondiHaut(Math.max(maxBloc, maxP, f ? f * 1.15 : 0, 100) * 1.06, 50);
  return {
    duree: Math.max(blocs.length ? blocs[blocs.length - 1].fin : 0, dureeFaite, 1), efforts, dureePrevue, dureeFaite,
    unite, formeSeule, haut, blocs, puissance, cardio, fcBas, fcHaut, ftp: f,
  };
}

// ─── Géométrie : en pixels, pour un SVG (web ou react-native-svg) ───

export type Geometrie = {
  blocs: { points: string; niveau: Niveau; cx: number; haut: number; large: number; fait: number | null; prevu: number }[];
  puissance: string | null;       // chemin SVG « M x y L … »
  cardio: string | null;
  yGrad: { y: number; texte: string }[];      // graduations de gauche (watts)
  fcGrad: { y: number; texte: string }[];     // graduations de droite (bpm)
  efforts: { cx: number; haut: number; fait: number; etat: "oui" | "dessous" | "dessus" }[];   // une étiquette par bloc fait
  xGrad: { x: number; texte: string }[];      // minutes
  ftpY: number | null;
  finPrevue: number | null;       // x de la fin du prévu, si le fait a duré plus longtemps
};

const chemin = (pts: [number, number][]) =>
  pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

export function geometrie(s: Superposition, L: number, H: number): Geometrie {
  const X = (sec: number) => (sec / s.duree) * L;
  const Y = (v: number) => H - (Math.min(v, s.haut) / s.haut) * H;
  const YF = (b: number) => H - ((Math.min(Math.max(b, s.fcBas), s.fcHaut) - s.fcBas) / (s.fcHaut - s.fcBas)) * H;
  const ecart = L > 400 ? 1.5 : 1;   // l'interstice entre deux blocs, comme le dessin
  const blocs = s.blocs.map((b) => {
    const x0 = X(b.debut) + ecart / 2, x1 = Math.max(x0 + 0.5, X(b.fin) - ecart / 2);
    return {
      points: `${x0.toFixed(1)},${H} ${x0.toFixed(1)},${Y(b.de).toFixed(1)} ${x1.toFixed(1)},${Y(b.a).toFixed(1)} ${x1.toFixed(1)},${H}`,
      niveau: b.niveau, cx: (x0 + x1) / 2, haut: Math.min(Y(b.de), Y(b.a)), large: x1 - x0, fait: b.fait,
      prevu: Math.round((b.de + b.a) / 2),
    };
  });
  const pasW = s.haut > 700 ? 200 : s.haut > 300 ? 100 : 50;
  const yGrad = s.unite === "W"
    ? Array.from({ length: Math.floor(s.haut / pasW) + 1 }, (_, i) => i * pasW).filter((v) => v > 0).map((v) => ({ y: Y(v), texte: String(v) }))
    : [];
  const pasF = s.fcHaut - s.fcBas > 80 ? 40 : 20;
  const fcGrad = s.cardio
    ? Array.from({ length: 10 }, (_, i) => Math.ceil(s.fcBas / pasF) * pasF + i * pasF).filter((b) => b > s.fcBas && b < s.fcHaut).map((b) => ({ y: YF(b), texte: String(b) }))
    : [];
  const min = s.duree / 60;
  const pasX = min > 150 ? 30 : min > 75 ? 15 : min > 30 ? 10 : 5;
  const xGrad = Array.from({ length: Math.floor(min / pasX) + 1 }, (_, i) => i * pasX).map((m) => ({ x: X(m * 60), texte: m ? `${m}′` : "0" }));
  const efforts = s.efforts.filter((e) => e.debut != null).map((e) => ({
    cx: (X(e.debut!) + X(e.fin!)) / 2, haut: Math.min(...s.blocs.filter((b) => b.fin > e.debut! + 1 && b.debut < e.fin! - 1).map((b) => Y(Math.max(b.de, b.a)))), fait: e.fait!,
    etat: e.etat === "tenu" ? "oui" as const : e.etat as "dessous" | "dessus",
  }));
  return {
    blocs, efforts,
    puissance: s.puissance ? chemin(s.puissance.map(([t, w]) => [X(t), Y(w)])) : null,
    cardio: s.cardio ? chemin(s.cardio.map(([t, b]) => [X(t), YF(b)])) : null,
    yGrad, fcGrad, xGrad,
    ftpY: s.unite === "W" && s.ftp ? Y(s.ftp) : null,
    finPrevue: s.blocs.length && s.dureeFaite > s.blocs[s.blocs.length - 1].fin + 30 ? X(s.blocs[s.blocs.length - 1].fin) : null,
  };
}

/** Le bloc est-il tenu ? Puissance moyenne à ±7 % de la cible (ou au-dessus pour un bloc facile, sans importance). */
export function blocTenu(b: { fait: number | null; prevu: number }): "oui" | "dessous" | "dessus" | null {
  if (b.fait == null || !(b.prevu > 0)) return null;
  const r = b.fait / b.prevu;
  return r < 0.93 ? "dessous" : r > 1.07 ? "dessus" : "oui";
}
