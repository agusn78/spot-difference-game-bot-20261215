// Level definitions for The Brass Orrery.
//
// Each level is one richly detailed planetarium scene drawn twice. The right
// panel is the same scene with a handful of deliberate alterations; every
// alteration ("difference") names the scene element it changes (kind), where
// it sits in the 600x600 scene space (x, y), how generous its click target is
// (r), and the label announced when a player finds it. The scene painter in
// scene.js reads these definitions, so what can be clicked is exactly what
// was changed — the two can never drift apart.

export const SCENE_SIZE = 600;

// A difference: kind picks the altered element, x/y/r the click target.
function diff(kind, x, y, r, label) {
  return { kind, x, y, r, label };
}

export const LEVELS = [
  {
    id: 'orrery',
    name: 'I · The Brass Orrery',
    tagline: 'Ten alterations hide in the planetarium.',
    seed: 1207,
    par: 150,
    palette: {
      skyTop: '#0a1233', skyMid: '#12245c', skyLow: '#1d2f6e',
      nebulaA: 'rgba(64,120,220,0.20)', nebulaB: 'rgba(150,80,220,0.16)',
      brass: '#d9a441', brassLight: '#f4cf7d', brassDark: '#8a5f1d',
      ink: '#e9e2c8', accent: '#53d8e8', floor: '#241a3e', floorLine: '#3a2a63',
      banner: '#7c2340', bannerTrim: '#f4cf7d',
    },
    sun: { x: 300, y: 292 },
    differences: [
      diff('lantern', 78, 104, 40, 'The hanging lantern has gone dark'),
      diff('comet', 478, 92, 46, 'The comet lost its tail'),
      diff('ringedPlanet', 448, 196, 48, 'The ringed planet shed its ring'),
      diff('moon', 168, 208, 38, 'A little moon is missing'),
      diff('sunFace', 300, 292, 58, 'The sun changed its face'),
      diff('banner', 58, 318, 42, 'The banner sigil changed'),
      diff('constellation', 118, 438, 46, 'A new star joined the constellation'),
      diff('bandedPlanet', 238, 462, 48, 'The violet planet grew a band'),
      diff('clockHand', 104, 528, 42, 'The astrolabe clock tells another time'),
      diff('gear', 508, 512, 48, 'The great gear turned copper'),
    ],
  },
  {
    id: 'conservatory',
    name: 'II · Verdigris Conservatory',
    tagline: 'Nine alterations among the glass and gears.',
    seed: 4413,
    par: 140,
    palette: {
      skyTop: '#06231f', skyMid: '#0b3d36', skyLow: '#14524a',
      nebulaA: 'rgba(60,220,180,0.16)', nebulaB: 'rgba(220,190,80,0.13)',
      brass: '#c9973f', brassLight: '#ecd28a', brassDark: '#77571e',
      ink: '#e6ecd2', accent: '#7df0c8', floor: '#12302a', floorLine: '#1f4d43',
      banner: '#14524a', bannerTrim: '#ecd28a',
    },
    sun: { x: 300, y: 282 },
    differences: [
      diff('comet', 112, 88, 46, 'The comet lost its tail'),
      diff('lantern', 522, 108, 40, 'The hanging lantern has gone dark'),
      diff('moon', 432, 214, 38, 'A little moon is missing'),
      diff('ringedPlanet', 152, 202, 48, 'The ringed planet shed its ring'),
      diff('sunFace', 300, 282, 58, 'The sun changed its face'),
      diff('banner', 542, 322, 42, 'The banner sigil changed'),
      diff('bandedPlanet', 372, 466, 48, 'The violet planet grew a band'),
      diff('constellation', 484, 442, 46, 'A new star joined the constellation'),
      diff('gear', 96, 514, 48, 'The great gear turned copper'),
    ],
  },
  {
    id: 'dawn',
    name: 'III · Dawn Observatory',
    tagline: 'Eight alterations, smaller and slyer.',
    seed: 9021,
    par: 130,
    palette: {
      skyTop: '#2b1035', skyMid: '#57204e', skyLow: '#8a3a56',
      nebulaA: 'rgba(255,150,110,0.18)', nebulaB: 'rgba(140,90,230,0.18)',
      brass: '#e0aa4e', brassLight: '#ffd98f', brassDark: '#8a5f1d',
      ink: '#f7e8d2', accent: '#ffb37d', floor: '#33182e', floorLine: '#55284c',
      banner: '#57204e', bannerTrim: '#ffd98f',
    },
    sun: { x: 300, y: 300 },
    differences: [
      diff('lantern', 300, 76, 38, 'The hanging lantern has gone dark'),
      diff('ringedPlanet', 470, 178, 44, 'The ringed planet shed its ring'),
      diff('moon', 138, 196, 36, 'A little moon is missing'),
      diff('comet', 512, 330, 44, 'The comet lost its tail'),
      diff('sunFace', 300, 300, 56, 'The sun changed its face'),
      diff('constellation', 150, 452, 44, 'A new star joined the constellation'),
      diff('clockHand', 498, 520, 40, 'The astrolabe clock tells another time'),
      diff('bandedPlanet', 252, 478, 46, 'The violet planet grew a band'),
    ],
  },
];

// The difference of a given kind in a level, or null when the level leaves
// that element untouched (both panels then draw it identically).
export function differenceOfKind(level, kind) {
  return level.differences.find((d) => d.kind === kind) ?? null;
}
