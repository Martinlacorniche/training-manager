// ─────────────────────────────────────────────────────────────────────────
// Le plan d'une course (24/12/2026, maquette validée par Martin) : tout se
// calcule seul, à partir du parcours et des chiffres de l'athlète. Une donnée
// qui manque ne s'invente pas : on passe au cœur, puis à la sensation.
// Fichier partagé app ↔ site (Site-Coach/src/app/plan-course.ts) : garder les
// deux identiques.
// Repères : niveau de course (Daniels & Gilbert 1979), coût de la pente
// (Minetti 2002), 100 m de montée ≈ 1 km en trail, 60 g de sucre par heure au
// plus (au-delà il faut un ventre entraîné).
// ─────────────────────────────────────────────────────────────────────────

export type SportCourse = "route" | "trail" | "velo" | "velo_groupe";
export type Parcours = [km: number, alt: number][];
export type Morceau = { de: number; a: number; couleur: string };
export type Ligne = { titre: string; sous: string; valeur: string; unite: string; couleur: string };
export type Entree = {
  sport: SportCourse; km: number; dplus: number; parcours: Parcours | null;
  ftp?: number | null; poids?: number | null; vma?: number | null;
  /** Vitesse critique en m/s (VRAIMENT mesurée), et niveau de course avec sa fourchette. */
  cs?: number | null; niveau?: number | null;
  zones?: number[] | null;          // seuils cardio [0, z2, z3, z4, z5]
  viseH?: number | null;            // temps visé, en heures
  chaleurMin?: number | null;       // minutes perdues à la chaleur (fonction « chaleur »)
};
export type Plan = {
  dureeMin: number | null; bas: number | null; haut: number | null; vise: boolean;
  sucre: number | null; lignes: Ligne[]; morceaux: Morceau[]; ravitos: number[];
  manger: { titre: string; sous: string } | null;
};

export const TEINTES = { doux: "#1d4ed8", regulier: "#047857", cote: "#c2410c", fort: "#be123c", descente: "#0e7490" };
const T = TEINTES;

export const SPORTS_COURSE: { cle: SportCourse; nom: string }[] = [
  { cle: "route", nom: "Route" }, { cle: "trail", nom: "Trail" }, { cle: "velo", nom: "Vélo seul" }, { cle: "velo_groupe", nom: "Vélo en groupe" },
];

/** Le sport quand il saute aux yeux dans le nom ; sinon on demande. */
export function devinerSport(nom: string | null | undefined): SportCourse | null {
  const n = (nom ?? "").toLowerCase();
  if (/trail|utmb|skyrace|ultra/.test(n)) return "trail";
  if (/marathon|semi\b|\b(5|10|15|20) ?km|corrida|foul[ée]es/.test(n)) return "route";
  if (/cyclo|gran ?fondo|v[ée]lo/.test(n)) return "velo_groupe";
  return null;
}

// ── Le parcours ───────────────────────────────────────────────────────────

/** Un fichier GPX → distance et altitude, sans garder la position. */
export function lireGpx(texte: string): ParcoursLu | null {
  const brut: { la: number; lo: number; e: number | null }[] = [];
  for (const m of texte.matchAll(/<(trkpt|rtept)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g)) {
    const la = Number(/\blat=["']([^"']+)/.exec(m[2])?.[1]), lo = Number(/\blon=["']([^"']+)/.exec(m[2])?.[1]);
    const e = /<ele>\s*([-\d.]+)/.exec(m[4] ?? "")?.[1];
    if (Number.isFinite(la) && Number.isFinite(lo)) brut.push({ la, lo, e: e == null ? null : Number(e) });
  }
  if (brut.length < 10 || brut.filter((p) => p.e != null).length < brut.length * 0.8) return null;
  const rad = Math.PI / 180;
  let d = 0, alt = brut.find((p) => p.e != null)!.e!;
  const pts: Parcours = brut.map((p, i) => {
    if (i) {
      const q = brut[i - 1], a = Math.sin(((p.la - q.la) * rad) / 2) ** 2 + Math.cos(p.la * rad) * Math.cos(q.la * rad) * Math.sin(((p.lo - q.lo) * rad) / 2) ** 2;
      d += 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
    }
    if (p.e != null && Number.isFinite(p.e)) alt = p.e;
    return [d, alt];
  });
  return ranger(pts);
}

export type ParcoursLu = { parcours: Parcours; km: number; dplus: number };
/** Des points bruts (km, altitude) → le parcours qu'on garde. */
export function ranger(pts: Parcours): ParcoursLu | null {
  const d = pts.length ? pts[pts.length - 1][0] : 0;
  if (!(d >= 0.5) || pts.length < 10) return null;
  const lisse = regulier(pts, Math.min(400, Math.max(60, Math.round(d * 20))));
  return { parcours: lisse.map(([k, a]) => [Math.round(k * 1000) / 1000, Math.round(a * 10) / 10]), km: Math.round(d * 10) / 10, dplus: Math.round(denivele(lisse)) };
}

/** Des points à pas constant, altitude moyennée autour de chacun : le GPS tremble. */
function regulier(pts: Parcours, n: number): Parcours {
  const fin = pts[pts.length - 1][0], pas = fin / (n - 1), demi = Math.max(pas, 0.05);
  let i0 = 0;
  return Array.from({ length: n }, (_, i) => {
    const k = i * pas;
    while (i0 < pts.length - 1 && pts[i0][0] < k - demi) i0++;
    let s = 0, c = 0;
    for (let j = i0; j < pts.length && pts[j][0] <= k + demi; j++) { s += pts[j][1]; c++; }
    return [k, c ? s / c : altitudeA(pts, k)];
  });
}

export function altitudeA(p: Parcours, km: number): number {
  let i = 1;
  while (i < p.length - 1 && p[i][0] < km) i++;
  const [a, b] = [p[i - 1], p[i]], l = b[0] - a[0];
  return l > 0 ? a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (km - a[0]) / l)) : a[1];
}

/** Montée totale, en oubliant les bosses de moins de 3 m. */
export function denivele(p: Parcours): number {
  let ref = p[0][1], d = 0;
  for (const [, a] of p) { if (a > ref + 3) { d += a - ref; ref = a; } else if (a < ref) ref = a; }
  return d;
}

export type Cote = { de: number; a: number; gain: number; pente: number };
/** Les vraies montées : assez hautes et assez raides pour changer l'effort. */
export function montees(p: Parcours, sport: SportCourse): Cote[] {
  const velo = sport === "velo" || sport === "velo_groupe";
  const gainMin = velo ? 60 : sport === "trail" ? 60 : 15, penteMin = velo ? 0.025 : sport === "trail" ? 0.05 : 0.02;
  const out: Cote[] = [];
  let bas = 0, haut = 0;
  const poser = () => {
    // Le faux plat du pied et du sommet ne fait pas partie de la montée.
    const doux = (i: number) => (p[i + 1][1] - p[i][1]) / (Math.max(1e-6, p[i + 1][0] - p[i][0]) * 1000) < penteMin * 0.6;
    let d = bas, f = haut;
    while (d < f && doux(d)) d++;
    while (f > d && doux(f - 1)) f--;
    const gain = p[f][1] - p[d][1], l = (p[f][0] - p[d][0]) * 1000;
    if (gain >= gainMin && l > 0 && gain / l >= penteMin) out.push({ de: p[d][0], a: p[f][0], gain, pente: gain / l });
  };
  for (let i = 1; i < p.length; i++) {
    if (p[i][1] > p[haut][1]) haut = i;
    const gain = p[haut][1] - p[bas][1];
    // Un creux au milieu d'une montée ne la coupe pas s'il est petit devant elle.
    if (p[haut][1] - p[i][1] > Math.max(gainMin / 6, gain * 0.15)) { if (gain > 0) poser(); bas = haut = i; }
    else if (p[i][1] < p[bas][1]) bas = haut = i;
  }
  poser();
  return out;
}

// ── La vitesse ────────────────────────────────────────────────────────────

const pctTenable = (t: number) => (t <= 300 ? 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t) : 0.804 * Math.pow(t / 300, -0.07));

/** km « à plat » → minutes, avec ce qu'on sait de l'athlète. */
function minutesAPlat(km: number, e: Entree): number | null {
  if (e.niveau || e.vma) {
    let t = km * 5;
    for (let i = 0; i < 40; i++) {
      const pct = pctTenable(Math.max(4, t));
      // Sans course récente, la VMA ne dit rien de l'endurance : 3 % de prudence.
      const v = e.niveau
        ? (-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (4.6 + e.niveau * pct))) / (2 * 0.000104)
        : (e.vma! * 1000 / 60) * pct * 0.97;
      t = (t + (km * 1000) / v) / 2;
    }
    return t;
  }
  if (e.cs) return (km * 1000) / (e.cs * (km <= 12 ? 1 : km <= 25 ? 0.93 : km <= 45 ? 0.85 : 0.75)) / 60;
  return null;
}

/** Combien coûte 1 km à cette pente, contre 1 km à plat. */
function coutPente(i: number, sport: SportCourse): number {
  if (sport === "trail") return i > 0 ? 1 + 10 * i : i < -0.15 ? 1 + (-i - 0.15) * 3 : 1;
  const x = Math.max(-0.2, Math.min(0.2, i));
  const c = (155.4 * x ** 5 - 30.4 * x ** 4 - 43.3 * x ** 3 + 46.3 * x ** 2 + 19.5 * x + 3.6) / 3.6;
  return Math.max(0.92, c);     // en descente, les jambes freinent : le gain est limité
}

/** Vitesse à vélo (m/s) pour des watts donnés, à cette pente. */
function vitesseVelo(w: number, masse: number, pente: number, groupe: boolean): number {
  const cda = groupe ? 0.22 : 0.32, r = masse * 9.81 * (0.005 + pente);
  let bas = 0.5, haut = 18;                                       // 65 km/h au plus en descente
  for (let i = 0; i < 40; i++) { const v = (bas + haut) / 2; if ((r + 0.6 * cda * v * v) * v < w * 0.97) bas = v; else haut = v; }
  return (bas + haut) / 2;
}

/** Part de la FTP qu'on tient, selon la durée. */
const partFtp = (h: number) => { const t = [[1, 0.95], [2, 0.85], [3, 0.8], [4, 0.76], [5, 0.73], [7, 0.68]]; if (h <= 1) return 0.95; for (let i = 1; i < t.length; i++) if (h <= t[i][0]) return t[i - 1][1] + ((h - t[i - 1][0]) / (t[i][0] - t[i - 1][0])) * (t[i][1] - t[i - 1][1]); return 0.65; };
const partCote = (min: number, h: number) => Math.min(min <= 8 ? 1.02 : min <= 20 ? 0.95 : 0.88, h > 5 ? 0.85 : h > 3.5 ? 0.92 : 1.02);

// ── Le plan ───────────────────────────────────────────────────────────────

const virgule = (x: number) => String(Math.round(x * 10) / 10).replace(".", ",");
const rond = (x: number) => String(Math.round(x));
export const allureTexte = (sKm: number) => { const s = Math.round(sKm); return `${Math.floor(s / 60)}'${String(s % 60).padStart(2, "0")}`; };
export const dureeTexte = (min: number) => { const m = Math.round(min); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };
const kms = (de: number, a: number) => `km ${rond(de)} à ${rond(a)}`;
function ou(c: Cote[]): string {
  if (c.length === 1) return kms(c[0].de, c[0].a);
  const l = c.slice(0, 4).map((x) => rond(x.de));
  return c.length > 4 ? `${c.length} montées, la plus haute au km ${rond([...c].sort((a, b) => b.gain - a.gain)[0].de)}` : `aux km ${l.slice(0, -1).join(", ")} et ${l[l.length - 1]}`;
}

export function planCourse(e: Entree): Plan | null {
  if (!(e.km > 0)) return null;
  const velo = e.sport === "velo" || e.sport === "velo_groupe", groupe = e.sport === "velo_groupe", trail = e.sport === "trail";
  // Le parcours est remis à la distance annoncée : un GPX fait rarement pile la bonne.
  const brut = e.parcours && e.parcours.length > 9 ? e.parcours : null;
  const ech = brut ? e.km / brut[brut.length - 1][0] : 1;
  const p: Parcours | null = brut ? brut.map(([k, a]) => [k * ech, a]) : null;
  const cotes = p ? montees(p, e.sport) : [];
  const dansCote = (k: number) => cotes.find((c) => k >= c.de && k < c.a);
  const pas = p ? p.slice(1).map((b, i) => ({ de: p[i][0], a: b[0], l: b[0] - p[i][0], pente: Math.max(-0.4, Math.min(0.4, (b[1] - p[i][1]) / Math.max(1, (b[0] - p[i][0]) * 1000))) })) : null;
  const vise = !!e.viseH && e.viseH > 0;

  // 1. La durée, puis le temps passé sur chaque petit pas (il place les ravitos).
  let duree: number | null = null, marge = trail ? 0.12 : e.niveau || e.cs ? 0.03 : 0.05;
  const effort = pas ? pas.reduce((s, x) => s + x.l * coutPente(x.pente, e.sport), 0) : e.km + (e.dplus || 0) / 100;
  let poidsPas: number[] | null = pas ? pas.map((x) => x.l * (velo ? 1 : coutPente(x.pente, e.sport))) : null;
  if (!velo) duree = minutesAPlat(effort, e);
  else if (e.ftp && e.poids) {
    marge = groupe ? 0.1 : 0.06;
    const masse = e.poids + 9;
    let h = e.km / 30;
    for (let i = 0; i < 8; i++) {
      const w = e.ftp * partFtp(h) * (groupe ? 0.9 : 1);
      if (pas) {
        poidsPas = pas.map((x) => (x.l * 1000) / vitesseVelo(dansCote((x.de + x.a) / 2) ? e.ftp! * partCote(15, h) : w, masse, x.pente, groupe && x.pente < 0.04) / 60);
        h = poidsPas.reduce((a, b) => a + b, 0) / 60;
      } else {
        // Sans parcours : le plat, plus ce que coûte de hisser le poids en haut.
        h = (e.km * 1000) / vitesseVelo(w, masse, 0, groupe) / 3600 + (masse * 9.81 * (e.dplus || 0) * 0.55) / w / 3600;
      }
    }
    duree = h * 60;
  }
  if (duree && !vise && e.chaleurMin) duree += e.chaleurMin;
  const bas = duree && !vise ? duree * (1 - marge) : null, haut = duree && !vise ? duree * (1 + marge) : null;
  if (vise) duree = e.viseH! * 60;

  // 2. Les lignes, et la couleur de chaque morceau du profil.
  const z = e.zones && e.zones.length >= 5 && e.zones[4] > 60 ? e.zones : null;
  const h = duree ? duree / 60 : e.km / (velo ? 27 : trail ? 7 : 10);
  const coeur = (i: number, sinon: string) => (z ? { valeur: rond(z[i]), unite: "bpm max" } : { valeur: sinon, unite: "" });
  const lignes: Ligne[] = [];
  let debut = 0, fin = e.km;
  if (velo) {
    debut = groupe ? Math.min(8, e.km * 0.1) : Math.min(10, e.km * 0.1); fin = e.km * 0.9;
    const w = (part: number, sinon: string) => (e.ftp ? { valeur: String(Math.round((e.ftp * part) / 5) * 5), unite: "W" } : coeur(part > 0.9 ? 4 : 3, sinon));
    lignes.push(groupe ? { titre: "Le départ, bien placé", sous: "jusqu'à ce qu'un groupe se forme", ...w(1, "ça pique"), couleur: T.fort }
      : { titre: "Le départ, tranquille", sous: `les ${rond(debut)} premiers km`, ...w(partFtp(h) * 0.93, "facile"), couleur: T.doux });
    lignes.push(groupe ? { titre: "À l'abri dans le groupe", sous: "dans les roues, jamais devant", valeur: "au calme", unite: "", couleur: T.regulier }
      : { titre: "Ton rythme", sous: "sur le plat", ...w(partFtp(h), "régulier"), couleur: T.regulier });
    if (cotes.length) {
      const min = Math.max(...cotes.map((c) => c.gain / 15));   // environ 900 m de montée par heure
      lignes.push({ titre: cotes.length > 1 ? "Les montées" : "La montée", sous: ou(cotes), ...w(partCote(min, h), "sans t'essouffler"), couleur: T.cote });
    } else if (!p && e.dplus / e.km > 8) lignes.push({ titre: "Les montées", sous: "sans te mettre dans le rouge", ...w(partCote(15, h), "sans t'essouffler"), couleur: T.cote });
    lignes.push({ titre: "La fin", sous: `les ${rond(e.km - fin)} derniers km`, valeur: "ce qu'il reste", unite: "", couleur: T.fort });
  } else if (trail) {
    debut = e.km * 0.2; fin = e.km * 0.8;
    const raide = cotes.filter((c) => c.pente >= 0.12);
    lignes.push({ titre: "Le départ, tranquille", sous: kms(0, debut), ...coeur(3, "tu peux parler"), couleur: T.doux });
    if (cotes.length || e.dplus / e.km > 15) lignes.push({ titre: cotes.length === 1 ? "La montée" : "Les montées", sous: cotes.length ? ou(cotes) : "sans courir à tout prix", ...(raide.length || (!p && e.dplus / e.km > 40) ? { valeur: "en marchant", unite: "" } : coeur(4, "petits pas")), couleur: T.cote });
    lignes.push({ titre: "Le reste", sous: "souple, surtout en descente", ...coeur(3, "à l'aise"), couleur: T.regulier });
    lignes.push({ titre: "Le dernier morceau", sous: kms(fin, e.km), valeur: "si ça va, vas-y", unite: "", couleur: T.fort });
  } else {
    const court = e.km <= 12, long = e.km > 30;
    debut = court ? 1 : Math.min(5, Math.round(e.km * 0.14)); fin = court ? e.km : Math.round(e.km * (long ? 0.83 : 0.76));
    const fDebut = 1.02, fFin = long || court ? 1 : 0.985;
    // L'allure « à plat » qui, avec ces écarts et ces côtes, donne exactement la durée.
    const facteur = (k: number) => (k < debut ? fDebut : k >= fin ? fFin : 1);
    const somme = pas ? pas.reduce((s, x) => s + x.l * coutPente(x.pente, "route") * facteur((x.de + x.a) / 2), 0) : (debut * fDebut + (fin - debut) + (e.km - fin) * fFin) + (e.dplus || 0) / 100;
    const base = duree ? (duree * 60) / somme : null;
    const a = (f: number, sinon: string) => (base ? { valeur: allureTexte(base * f), unite: "/km" } : { valeur: sinon, unite: "" });
    lignes.push({ titre: "On se retient", sous: court ? "le premier km" : kms(0, debut), ...a(fDebut, "facile"), couleur: T.doux });
    lignes.push({ titre: "Ton allure", sous: court ? "jusqu'au bout" : kms(debut, fin), ...a(1, "régulier"), couleur: T.regulier });
    if (cotes.length) lignes.push({ titre: cotes.length > 1 ? "Les côtes" : "La côte", sous: ou(cotes), ...coeur(h > 2.5 ? 3 : 4, "même effort, moins vite"), couleur: T.cote });
    if (!court) lignes.push(long ? { titre: "Tu tiens", sous: kms(fin, e.km), ...a(1, "au mental"), couleur: T.fort } : { titre: "Tu lâches tout", sous: kms(fin, e.km), ...a(fFin, "tout ce qu'il reste"), couleur: T.fort });
  }

  const teinte = (k: number) => (dansCote(k) ? T.cote : k < debut ? (groupe ? T.fort : T.doux) : k >= fin ? T.fort : T.regulier);
  const bornes = [...new Set([0, debut, fin, e.km, ...cotes.flatMap((c) => [c.de, c.a])])].filter((x) => x >= 0 && x <= e.km).sort((x, y) => x - y);
  const morceaux: Morceau[] = [];
  for (let i = 1; i < bornes.length; i++) {
    const c = teinte((bornes[i - 1] + bornes[i]) / 2), d = morceaux[morceaux.length - 1];
    if (d && d.couleur === c) d.a = bornes[i]; else morceaux.push({ de: bornes[i - 1], a: bornes[i], couleur: c });
  }

  // 3. Manger : rien sous 1 h 15, puis 45 g/h, 60 g/h au-delà de 2 h 30.
  const ravitos: number[] = [];
  let sucre: number | null = null, manger: Plan["manger"] = null;
  if (duree) {
    if (duree < 75) manger = { titre: "Rien à manger pendant", sous: "bois si tu as soif" };
    else {
      const toutes = duree < 150 ? 35 : 25;
      sucre = duree < 150 ? 45 : 60;
      const tot = poidsPas ? poidsPas.reduce((x, y) => x + y, 0) : 0;
      for (let t = 30; t <= duree - 15; t += toutes) {
        let k = (e.km * t) / duree;
        if (pas && poidsPas) { let r = (t / duree) * tot, i = 0; while (i < pas.length - 1 && r > poidsPas[i]) r -= poidsPas[i++]; k = pas[i].de + pas[i].l * Math.min(1, r / poidsPas[i]); }
        ravitos.push(k);
      }
      manger = !velo && !trail && ravitos.length <= 6
        ? { titre: ravitos.length > 1 ? `${ravitos.length} gels : km ${ravitos.slice(0, -1).map(rond).join(", ")} et ${rond(ravitos[ravitos.length - 1])}` : `1 gel au km ${rond(ravitos[0])}`, sous: "avec une gorgée d'eau" }
        : { titre: `Mange toutes les ${toutes} min`, sous: "un gel ou une barre, et bois régulièrement" };
    }
  }
  return { dureeMin: duree, bas, haut, vise, sucre, lignes, morceaux, ravitos, manger };
}

/** Le profil en points d'écran ; sans parcours, pas de dessin. */
export function traceProfil(p: Parcours, l: number, h: number, marge = 14): { x: number; y: number }[] {
  const alts = p.map((q) => q[1]), min = Math.min(...alts), etendue = Math.max(40, Math.max(...alts) - min), fin = p[p.length - 1][0];
  return p.map(([k, a]) => ({ x: Math.round((k / fin) * l * 10) / 10, y: Math.round((h - 12 - ((a - min) / etendue) * (h - 12 - marge)) * 10) / 10 }));
}
export const kmTexte = virgule;
