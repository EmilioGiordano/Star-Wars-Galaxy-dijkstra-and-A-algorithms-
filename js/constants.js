export const C = {
  bg:      '#0a0a0f',
  cyan:    '#4a9b9b',
  cyanB:   '#7dd8d8',
  gold:    '#c4956a',
  copper:  '#b87333',
  crimson: '#8b1a1a',
  electric:'#5ab4d4',
  red:     '#7a2020',
  white:   '#e8e0d0',
  green:   '#7dcc8a',
};

export const NODE_R = 18;
export const STAR_COUNT = 220;

export const NODES_DEF = [
  // ── Core cluster ──────────────────────────────────────────────
  { id: 0,  name: 'Coruscant',  x: 0.50, y: 0.44 },
  { id: 1,  name: 'Kashyyyk',   x: 0.33, y: 0.62 },
  { id: 2,  name: 'Bogano',     x: 0.18, y: 0.40 },
  { id: 3,  name: 'Dathomir',   x: 0.22, y: 0.72 },
  { id: 4,  name: 'Zeffo',      x: 0.38, y: 0.28 },
  { id: 5,  name: 'Ilum',       x: 0.58, y: 0.20 },
  { id: 6,  name: 'Jedha',      x: 0.70, y: 0.35 },
  { id: 7,  name: 'Nur',        x: 0.76, y: 0.55 },
  { id: 8,  name: 'Mandalore',  x: 0.62, y: 0.68 },
  { id: 9,  name: 'Tatooine',   x: 0.44, y: 0.80 },
  { id: 10, name: 'Mustafar',   x: 0.83, y: 0.72 },
  { id: 11, name: 'Brackett',   x: 0.28, y: 0.52 },

  // ── Outer rim additions ───────────────────────────────────────
  { id: 12, name: 'Hoth',       x: 0.08, y: 0.22 },
  { id: 13, name: 'Endor',      x: 0.12, y: 0.57 },
  { id: 14, name: 'Dagobah',    x: 0.32, y: 0.89 },
  { id: 15, name: 'Naboo',      x: 0.55, y: 0.90 },
  { id: 16, name: 'Bespin',     x: 0.87, y: 0.35 },
  { id: 17, name: 'Jakku',      x: 0.70, y: 0.84 },
  { id: 18, name: 'Kamino',     x: 0.91, y: 0.58 },
  { id: 19, name: 'Geonosis',   x: 0.78, y: 0.16 },
  { id: 20, name: 'Felucia',    x: 0.27, y: 0.12 },
];

export const EDGES_DEF = [
  // ── Original core edges ───────────────────────────────────────
  { a: 0,  b: 4,  w: 8  },
  { a: 0,  b: 6,  w: 12 },
  { a: 0,  b: 7,  w: 18 },
  { a: 0,  b: 8,  w: 15 },
  { a: 0,  b: 11, w: 10 },
  { a: 1,  b: 3,  w: 14 },
  { a: 1,  b: 9,  w: 11 },
  { a: 1,  b: 11, w: 9  },
  { a: 2,  b: 4,  w: 22 },
  { a: 2,  b: 11, w: 7  },
  { a: 3,  b: 9,  w: 16 },
  { a: 3,  b: 11, w: 19 },
  { a: 4,  b: 5,  w: 13 },
  { a: 5,  b: 6,  w: 10 },
  { a: 6,  b: 7,  w: 9  },
  { a: 7,  b: 8,  w: 7  },
  { a: 7,  b: 10, w: 14 },
  { a: 8,  b: 9,  w: 12 },
  { a: 8,  b: 10, w: 17 },
  { a: 9,  b: 10, w: 20 },

  // ── Outer rim connections ─────────────────────────────────────
  // Hoth (12)
  { a: 12, b: 2,  w: 18 },
  { a: 12, b: 4,  w: 24 },
  { a: 12, b: 20, w: 11 },

  // Endor (13)
  { a: 13, b: 2,  w: 15 },
  { a: 13, b: 3,  w: 18 },
  { a: 13, b: 11, w: 13 },

  // Dagobah (14)
  { a: 14, b: 1,  w: 20 },
  { a: 14, b: 3,  w: 12 },
  { a: 14, b: 9,  w: 14 },
  { a: 14, b: 15, w: 17 },

  // Naboo (15)
  { a: 15, b: 9,  w: 16 },
  { a: 15, b: 8,  w: 21 },
  { a: 15, b: 17, w: 13 },

  // Bespin (16)
  { a: 16, b: 6,  w: 15 },
  { a: 16, b: 7,  w: 12 },
  { a: 16, b: 18, w: 11 },
  { a: 16, b: 19, w: 10 },

  // Jakku (17)
  { a: 17, b: 10, w: 12 },
  { a: 17, b: 8,  w: 16 },

  // Kamino (18)
  { a: 18, b: 7,  w: 19 },
  { a: 18, b: 10, w: 15 },

  // Geonosis (19)
  { a: 19, b: 5,  w: 16 },
  { a: 19, b: 6,  w: 13 },

  // Felucia (20)
  { a: 20, b: 2,  w: 17 },
  { a: 20, b: 4,  w: 15 },
  { a: 20, b: 5,  w: 22 },
];
