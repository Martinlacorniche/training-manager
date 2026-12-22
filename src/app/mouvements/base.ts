// Fichier partagé app ↔ site : copie de App-Coach/lib/mouvements/base.ts — garder les deux identiques.
// ─────────────────────────────────────────────────────────────────────────
// La bibliothèque des mouvements (Martin, 30/09) : une silhouette vue de
// profil, décrite par ses articulations, qui passe d'une position à l'autre.
// Chaque mouvement = 2 à 4 positions + un rythme. Pas d'image, pas de vidéo :
// quelques octets, et le même style partout. Le côté PROCHE (droit) est plein,
// le côté ÉLOIGNÉ (gauche) plus pâle ; la jambe/le bras qui travaille est
// surligné.
//
// Repère : boîte 200 × 120, le sol en y = 110, la tête à gauche.
// ─────────────────────────────────────────────────────────────────────────

export type Pt = [number, number];
export type Pose = {
  tete: Pt; epaule: Pt; hanche: Pt;
  coudeD: Pt; mainD: Pt; genouD: Pt; chevilleD: Pt; piedD: Pt;   // côté proche (droit)
  coudeG: Pt; mainG: Pt; genouG: Pt; chevilleG: Pt; piedG: Pt;   // côté éloigné (gauche)
};
export type Membre = "jambeG" | "jambeD" | "brasG" | "brasD";
export type Mouvement = {
  id: string; nom: string;
  // Reconnaît l'intitulé d'un pas du chrono (en minuscules, sans accents).
  reconnait: (label: string) => boolean;
  poses: Pose[];
  // La séquence jouée en boucle : [indice de pose, durée d'arrivée en ms, durée de maintien en ms].
  sequence: [number, number, number][];
  travail?: Membre;
  face?: boolean;   // vu de face : les deux côtés au même plan (la tête a des yeux : il nous regarde)
  cote?: boolean;   // allongé sur le côté, face à nous : buste plus large (Martin, 30/09)
  regard?: false;   // vu de face mais de dos / de dessus, visage vers le sol : pas d'yeux
  // Ce que tiennent les mains (dessiné à chaque image, suit les mains) :
  // « halteres » = une dans chaque main, « haltere » = main proche seule,
  // « kettlebell » = tenue à deux mains (au niveau de mainD), « barre » = barre
  // vue par le bout (un disque aux mains), « elastique » = un trait des mains vers `ancre`.
  charge?: "halteres" | "haltere" | "kettlebell" | "barre" | "elastique" | "bebe";
  ancre?: Pt;
  // « cheville » : avec « elastique », le câble part de la cheville proche (kick-back à la poulie) et non des mains.
  attache?: "cheville";
  // Le décor fixe, en traits pâles : banc, chaise, mur, marche, barre de traction,
  // machine… [x1, y1, x2, y2] par trait.
  decor?: [number, number, number, number][];
};

export const sansAccent = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();


// Outils communs pour décrire les mouvements.
export const decale = (p: Pose, dx: number, dy: number): Pose =>
  Object.fromEntries(Object.entries(p).map(([k, [x, y]]) => [k, [x + dx, y + dy]])) as Pose;
// Côté : « gauche » / « droit(e) » dans l'intitulé.
export const cote = (l: string): "G" | "D" | null => (/gauche/.test(sansAccent(l)) ? "G" : /droit/.test(sansAccent(l)) ? "D" : null);
// Inverse la jambe/le bras qui travaille : échange les membres gauche et droit (vue de profil).
export const miroirMembres = (p: Pose): Pose => ({
  ...p, coudeD: p.coudeG, mainD: p.mainG, genouD: p.genouG, chevilleD: p.chevilleG, piedD: p.piedG,
  coudeG: p.coudeD, mainG: p.mainD, genouG: p.genouD, chevilleG: p.chevilleD, piedG: p.piedD,
});
