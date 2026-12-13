// Three hand-built maps. Terrain is the plan: groves to hold, a pond to
// funnel mites, sunpatches worth fighting over, stones that break shots.
// Legend: . meadow  g grove  s sunpatch  w pond  f bloom bed  # stone

export const MAPS = [
  {
    name: 'Map 1 · Dawn Meadow',
    objective: 'Defeat all 6 Ember Mites',
    intro: 'The swarm crossed the pond at dawn. Hold the grove line, shoot from the sunpatch, and do not let the spitter sit at range 2.',
    grid: [
      '....g...g..',
      '.f...#.....',
      '...g...s.g.',
      '.s...ww....',
      '.....ww..g.',
      '..g....#...',
      '....f...s..',
      '.g......g..',
    ],
    heroes: [[1, 6], [2, 7], [0, 4], [1, 5], [2, 5]],
    foes: [
      ['mite', 8, 1], ['mite', 9, 3], ['mite', 8, 5],
      ['spitter', 10, 2], ['mite', 7, 6], ['wisp', 10, 6],
    ],
  },
  {
    name: 'Map 2 · The Sunken Orchard',
    objective: 'Defeat all 7 foes + the Ash Brute',
    intro: 'Flooded rows split the orchard. The brute owns the middle lane; splash the mites where the pond squeezes them together.',
    grid: [
      '..g..#...g.',
      '....ww.....',
      '.s..ww..g..',
      '....ww..#..',
      '.g..ww.....',
      '....ww..s..',
      '..f.ww...g.',
      '.g....#....',
    ],
    heroes: [[0, 6], [1, 7], [0, 3], [1, 5], [2, 6]],
    foes: [
      ['mite', 8, 0], ['mite', 9, 2], ['spitter', 10, 1],
      ['brute', 7, 4], ['mite', 8, 6], ['wisp', 10, 5], ['spitter', 9, 7],
    ],
  },
  {
    name: 'Map 3 · Kiln Queen\'s Garden',
    objective: 'Defeat the Kiln Queen + her court',
    intro: 'Her garden burns in rings. Take the bloom beds, keep Lumen behind Bram, and spend every ability on the Queen.',
    grid: [
      '.g...s...g.',
      '...##.##...',
      '.f.......f.',
      '..g..s..g..',
      '....www....',
      '.s..www..s.',
      '..g.....g..',
      '.f...s...f.',
    ],
    heroes: [[1, 7], [2, 6], [0, 5], [1, 6], [3, 7]],
    foes: [
      ['queen', 5, 1], ['brute', 3, 2], ['brute', 7, 2],
      ['spitter', 1, 1], ['spitter', 9, 1], ['wisp', 2, 3],
      ['wisp', 8, 3], ['mite', 5, 3],
    ],
  },
];
