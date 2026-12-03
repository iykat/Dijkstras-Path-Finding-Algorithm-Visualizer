import {createGrid, neighbors, stepCost} from './grid';
import {Cell, type Grid} from './types';

/** Small deterministic PRNG (mulberry32) for reproducible tests. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Builds a grid from ASCII art: S start, E end, # wall, w weight. */
export function parseGrid(art: string): Grid {
  const lines = art
    .trim()
    .split('\n')
    .map(l => l.trim());
  const grid = createGrid(lines.length, lines[0].length);
  lines.forEach((line, r) =>
    [...line].forEach((ch, c) => {
      const i = r * grid.cols + c;
      if (ch === '#') grid.cells[i] = Cell.Wall;
      if (ch === 'w') grid.cells[i] = Cell.Weight;
      if (ch === 'S') grid.start = i;
      if (ch === 'E') grid.end = i;
    }),
  );
  return grid;
}

export function randomGrid(random: () => number, rows = 12, cols = 16) {
  const grid = createGrid(rows, cols);
  for (let i = 0; i < grid.cells.length; i++) {
    const roll = random();
    if (roll < 0.25) grid.cells[i] = Cell.Wall;
    else if (roll < 0.45) grid.cells[i] = Cell.Weight;
  }
  grid.start = Math.floor(random() * grid.cells.length);
  do grid.end = Math.floor(random() * grid.cells.length);
  while (grid.end === grid.start);
  grid.cells[grid.start] = Cell.Empty;
  grid.cells[grid.end] = Cell.Empty;
  return grid;
}

/**
 * Deliberately naive reference: Bellman-Ford style relaxation until nothing
 * changes. Returns the cheapest cost (or step count when `unweighted`), or
 * Infinity if the end is unreachable.
 */
export function referenceCost(grid: Grid, unweighted = false) {
  const dist = new Array(grid.cells.length).fill(Infinity);
  dist[grid.start] = 0;
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] === Infinity) continue;
      for (const n of neighbors(grid, i)) {
        const d = dist[i] + (unweighted ? 1 : stepCost(grid, n));
        if (d < dist[n]) {
          dist[n] = d;
          changed = true;
        }
      }
    }
  }
  return dist[grid.end];
}
