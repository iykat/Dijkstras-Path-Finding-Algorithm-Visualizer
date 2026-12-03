import {Cell} from '../types';
import type {Random} from './index';

/** Random odd number in [lo, hi] (both odd). */
const randomOdd = (lo: number, hi: number, random: Random) =>
  lo + 2 * Math.floor(random() * ((hi - lo) / 2 + 1));

/** Random even number strictly between lo and hi (both odd). */
const randomEven = (lo: number, hi: number, random: Random) =>
  lo + 1 + 2 * Math.floor(random() * ((hi - lo) / 2));

/**
 * Recursive division: start with an open room, split it with a wall that has
 * a single gap, then repeat on both halves. Expects odd dimensions.
 */
export function recursiveDivision(rows: number, cols: number, random: Random) {
  const cells = new Uint8Array(rows * cols);
  const wall = (r: number, c: number) => (cells[r * cols + c] = Cell.Wall);

  for (let c = 0; c < cols; c++) {
    wall(0, c);
    wall(rows - 1, c);
  }
  for (let r = 0; r < rows; r++) {
    wall(r, 0);
    wall(r, cols - 1);
  }

  // Each chamber spans rooms on odd rows/columns [r0..r1] × [c0..c1].
  const stack: [number, number, number, number][] = [
    [1, 1, rows - 2, cols - 2],
  ];
  while (stack.length > 0) {
    const [r0, c0, r1, c1] = stack.pop()!;
    const height = r1 - r0;
    const width = c1 - c0;
    if (height < 2 || width < 2) continue;

    const horizontal =
      height > width ? true : width > height ? false : random() < 0.5;
    if (horizontal) {
      const wr = randomEven(r0, r1, random);
      const gap = randomOdd(c0, c1, random);
      for (let c = c0; c <= c1; c++) if (c !== gap) wall(wr, c);
      stack.push([r0, c0, wr - 1, c1], [wr + 1, c0, r1, c1]);
    } else {
      const wc = randomEven(c0, c1, random);
      const gap = randomOdd(r0, r1, random);
      for (let r = r0; r <= r1; r++) if (r !== gap) wall(r, wc);
      stack.push([r0, c0, r1, wc - 1], [r0, wc + 1, r1, c1]);
    }
  }
  return cells;
}
