/* Géométrie de la maison, d'après le plan de l'énoncé (mètres).
 * x = vers la droite (est), y = vers le bas du plan (sud). Utilisée par la vue 3D et le plan 2D. */
window.MAISON = {
  size: { w: 7.4, d: 5.0 },
  rooms: {
    Cuisine: { label: 'Cuisine', poly: [[0, 0], [2.35, 0], [2.35, 1.5], [0, 1.5]], center: [1.15, 0.75], color: '#e6c99a', area: 3.53 },
    "Toilettes / Salle d'eau": { label: 'Toilettes', poly: [[2.35, 0], [4.4, 0], [4.4, 1.5], [2.35, 1.5]], center: [3.35, 0.75], color: '#b5d3ea', area: 3.08 },
    Chambre: { label: 'Chambre', poly: [[4.4, 0], [7.4, 0], [7.4, 3.5], [4.4, 3.5]], center: [5.9, 1.75], color: '#d0bce6', area: 10.45 },
    Sejour: { label: 'Séjour', poly: [[0, 1.5], [4.4, 1.5], [4.4, 3.5], [3.5, 3.5], [3.5, 4.85], [0, 4.85]], center: [1.75, 3.2], color: '#c3d9a8', area: 12.12 },
    Veranda: { label: 'Véranda', poly: [[3.5, 3.5], [7.4, 3.5], [7.4, 5.0], [3.5, 5.0]], center: [5.45, 4.25], color: '#c9b493', area: 6.30, outdoor: true }
  },
  // murs (segments) : extérieur épais, cloisons fines ; les ouvertures de portes sont laissées libres
  walls: [
    { a: [0, 4.85], b: [0, 0], t: 0.16 }, { a: [0, 0], b: [7.4, 0], t: 0.16 }, { a: [7.4, 0], b: [7.4, 3.5], t: 0.16 },
    { a: [4.4, 3.5], b: [7.4, 3.5], t: 0.16 }, { a: [0, 4.85], b: [3.5, 4.85], t: 0.16 },
    { a: [3.5, 3.5], b: [3.5, 4.85], t: 0.16 }, { a: [3.5, 3.5], b: [4.0, 3.5], t: 0.12 },
    { a: [2.35, 0], b: [2.35, 1.5], t: 0.1 }, { a: [4.4, 0], b: [4.4, 3.5], t: 0.1 },
    { a: [0, 1.5], b: [1.55, 1.5], t: 0.1 }, { a: [2.35, 1.5], b: [3.9, 1.5], t: 0.1 }
  ],
  // fenêtres = volets roulants (nom identique au volet dans ETS) ; sill/top en mètres
  windows: {
    'Cuisine volet': { a: [0.75, 0], b: [1.75, 0], sill: 0.9, top: 1.9 },
    'Toilettes volet': { a: [2.9, 0], b: [3.5, 0], sill: 1.2, top: 1.9 },
    'Séjour Ouest volet': { a: [0, 2.75], b: [0, 3.55], sill: 0.6, top: 1.9 },
    'Séjour Sud volet': { a: [1.05, 4.85], b: [2.15, 4.85], sill: 0.6, top: 1.9 },
    'Chambre volet': { a: [5.0, 3.5], b: [6.1, 3.5], sill: 0.6, top: 1.9 }
  },
  // contacts de fenêtre (SP4) : porte-fenêtre séjour -> véranda, fenêtre de la chambre
  contacts: {
    Sejour: { a: [3.5, 3.65], b: [3.5, 4.55], sill: 0, top: 2.1, door: true },
    Chambre: 'Chambre volet'
  },
  radiators: {
    Cuisine: { a: [1.85, 1.42], b: [2.25, 1.42] },
    "Toilettes / Salle d'eau": { a: [2.45, 1.42], b: [2.85, 1.42] },
    Chambre: { a: [7.3, 1.4], b: [7.3, 2.3] },
    Sejour: { a: [0.1, 3.75], b: [0.1, 4.55] }
  },
  // position des lampes : clé = mot du nom de la lampe dans ETS
  lamps: {
    Cuisine: { 'plafonnier': [1.2, 0.8], 'plan de travail': [0.5, 1.2] },
    "Toilettes / Salle d'eau": { 'plafonnier': [3.3, 0.8], 'miroir': [3.95, 0.3] },
    Chambre: { 'plafonnier': [5.9, 1.8], 'chevets': [6.9, 0.6] },
    Sejour: { 'plafonnier': [1.75, 3.15], 'appliques': [0.35, 4.45] },
    Veranda: { 'éclairage extérieur': [6.9, 4.65], 'prise': [6.2, 4.75] }
  },
  wallHeight: 2.5
};
window.MAISON.lampPos = function (L) {
  const N = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const m = window.MAISON.lamps[L.room] || {};
  const k = Object.keys(m).find(k => N(L.name).includes(N(k)));
  return k ? m[k] : null;
};
