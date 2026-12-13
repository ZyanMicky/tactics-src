// Sunpetal Command — unit classes, enemy kinds and terrain rules.
// Every number the forecast panel shows comes from these tables, so what
// the player reads before committing is exactly what combat resolves.

export const TILE = 76;
export const COLS = 11;
export const ROWS = 8;
export const BOARD_X = 28;
export const BOARD_Y = 92;

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, cover: 0, atk: 0, hit: 0, note: 'Open grass. No bonus.' },
  g: { name: 'Grove', cost: 2, cover: 2, atk: 0, hit: 0, note: '+2 DEF cover, costs 2 to enter.' },
  s: { name: 'Sunpatch', cost: 1, cover: 0, atk: 2, hit: 5, note: '+2 ATK and +5 HIT in the light.' },
  w: { name: 'Pond', cost: 3, cover: 0, atk: 0, hit: -15, note: 'Slow wading: cost 3, -15 HIT.' },
  f: { name: 'Bloom bed', cost: 1, cover: 1, atk: 0, hit: 0, note: '+1 DEF, restores 2 HP each dawn.' },
  '#': { name: 'Standing stone', cost: 99, cover: 0, atk: 0, hit: 0, note: 'Blocks movement and shots.' },
};

export const HEROES = [
  {
    id: 'bram', name: 'Bram', title: 'Beetle Knight', kind: 'beetle',
    hp: 30, atk: 9, def: 5, move: 4, range: [1, 1], hit: 92, crit: 5,
    color: '#2e7d6b', accent: '#ffd166',
    ability: { name: 'Shieldwall', key: '1', cooldown: 3, text: 'Bram and adjacent allies gain +4 DEF until next dawn.' },
    blurb: 'Front line. Holds the grove so others can shoot.',
  },
  {
    id: 'pippa', name: 'Pippa', title: 'Bee Lancer', kind: 'bee',
    hp: 22, atk: 10, def: 2, move: 6, range: [1, 1], hit: 90, crit: 18,
    color: '#f2b705', accent: '#3b2f2f',
    ability: { name: 'Sting Dash', key: '1', cooldown: 2, text: 'Strike for +4 damage; Pippa may move again after.' },
    blurb: 'Fastest wings on the field. Finishes wounded mites.',
  },
  {
    id: 'sora', name: 'Sora', title: 'Moth Archer', kind: 'moth',
    hp: 20, atk: 9, def: 1, move: 4, range: [2, 3], hit: 88, crit: 12,
    color: '#8e6cc8', accent: '#ffe9a8',
    ability: { name: 'Sun Arrow', key: '1', cooldown: 3, text: 'A piercing shot: full damage, ignores grove cover.' },
    blurb: 'Range 2-3. Deadly from a sunpatch, fragile up close.',
  },
  {
    id: 'lumen', name: 'Lumen', title: 'Firefly Medic', kind: 'firefly',
    hp: 21, atk: 6, def: 2, move: 5, range: [1, 2], hit: 90, crit: 5,
    color: '#57b8a2', accent: '#fff3b0',
    ability: { name: 'Pollen Mend', key: '1', cooldown: 2, text: 'Restore 9 HP to an ally within range 3.' },
    blurb: 'Keeps the squad standing. Glow marks her range.',
  },
  {
    id: 'tiko', name: 'Tiko', title: 'Frog Splashmage', kind: 'frog',
    hp: 24, atk: 8, def: 3, move: 4, range: [1, 2], hit: 86, crit: 8,
    color: '#4caf50', accent: '#c8f169',
    ability: { name: 'Splash Croak', key: '1', cooldown: 3, text: 'Splash every enemy around the target tile for 6.' },
    blurb: 'Pond-born. Punishes mites that bunch together.',
  },
];

export const ENEMIES = {
  mite: {
    name: 'Ember Mite', kind: 'mite', hp: 16, atk: 8, def: 1, move: 4,
    range: [1, 1], hit: 84, crit: 5, color: '#e4572e', accent: '#ffb703',
    blurb: 'Scuttles straight at the nearest hero.',
  },
  spitter: {
    name: 'Cinder Spitter', kind: 'spitter', hp: 14, atk: 8, def: 0, move: 3,
    range: [2, 2], hit: 82, crit: 8, color: '#c1443c', accent: '#ffd166',
    blurb: 'Lobs cinders from range 2. Rush it or out-range it.',
  },
  brute: {
    name: 'Ash Brute', kind: 'brute', hp: 34, atk: 12, def: 4, move: 3,
    range: [1, 1], hit: 80, crit: 5, color: '#6d4c41', accent: '#ff8c42',
    blurb: 'A walking kiln. Chip it from groves and sunpatches.',
  },
  wisp: {
    name: 'Smoke Wisp', kind: 'wisp', hp: 13, atk: 9, def: 0, move: 6,
    range: [1, 1], hit: 88, crit: 15, color: '#5a4a72', accent: '#cfc4e8',
    blurb: 'Fast and cruel. Hunts your weakest hero.',
  },
  queen: {
    name: 'Kiln Queen', kind: 'queen', hp: 46, atk: 13, def: 4, move: 3,
    range: [1, 2], hit: 86, crit: 10, color: '#9d2c2c', accent: '#ffd166',
    blurb: 'Mother of the ember swarm. End her, end the burning.',
  },
};

export const PHASE_LABEL = {
  player: 'PLAYER PHASE',
  enemy: 'ENEMY PHASE',
  won: 'MAP CLEARED',
  lost: 'SQUAD FALLEN',
};

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return TERRAIN['#'];
  return TERRAIN[map.grid[y][x]] || TERRAIN['.'];
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}
