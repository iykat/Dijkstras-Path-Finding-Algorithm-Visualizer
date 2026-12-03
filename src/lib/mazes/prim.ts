import {Cell} from '../types';
import type {Random} from './index';

const DIRECTIONS = [
  [-2, 0],
  [0, 2],
  [2, 0],
  [0, -2],
];

/**
 * Randomised Prim's algorithm: grow the maze from one room by repeatedly
 * connecting a random room on its border. Produces many short dead ends.
 * Expects odd dimensions.
 */
export function prim(rows: number, cols: number, random: Random) {
  const cells = new Uint8Array(rows * cols).fill(Cell.Wall);
  const index = (r: number, c: number) => r * cols + c;
  const inBounds = (r: number, c: number) =>
    r > 0 && r < rows - 1 && c > 0 && c < cols - 1;
  const queued = new Uint8Array(rows * cols);
  const frontier: [number, number][] = [];

  const carve = (r: number, c: number) => {
    cells[index(r, c)] = Cell.Empty;
    for (const [dr, dc] of DIRECTIONS) {
      const nr = r + dr;
      const nc = c + dc;
      if (
        inBounds(nr, nc) &&
        cells[index(nr, nc)] === Cell.Wall &&
        !queued[index(nr, nc)]
      ) {
        queued[index(nr, nc)] = 1;
        frontier.push([nr, nc]);
      }
    }
  };

  carve(1, 1);
  while (frontier.length > 0) {
    // Swap-remove a random frontier room.
    const pick = Math.floor(random() * frontier.length);
    const [r, c] = frontier[pick];
    frontier[pick] = frontier[frontier.length - 1];
    frontier.pop();

    const carvedNeighbours = DIRECTIONS.filter(([dr, dc]) => {
      const nr = r + dr;
      const nc = c + dc;
      return inBounds(nr, nc) && cells[index(nr, nc)] === Cell.Empty;
    });
    const [dr, dc] =
      carvedNeighbours[Math.floor(random() * carvedNeighbours.length)];
    cells[index(r + dr / 2, c + dc / 2)] = Cell.Empty;
    carve(r, c);
  }
  return cells;
}
