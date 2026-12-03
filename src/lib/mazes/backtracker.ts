import {Cell} from '../types';
import type {Random} from './index';

const DIRECTIONS = [
  [-2, 0],
  [0, 2],
  [2, 0],
  [0, -2],
];

/**
 * Randomised depth-first search ("recursive backtracker"): carve a corridor
 * in a random direction until stuck, then back up. Produces long, twisty
 * corridors. Expects odd dimensions.
 */
export function backtracker(rows: number, cols: number, random: Random) {
  const cells = new Uint8Array(rows * cols).fill(Cell.Wall);
  const open = (r: number, c: number) => (cells[r * cols + c] = Cell.Empty);
  const isWall = (r: number, c: number) => cells[r * cols + c] === Cell.Wall;

  const stack: [number, number][] = [[1, 1]];
  open(1, 1);
  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];
    const options = DIRECTIONS.filter(([dr, dc]) => {
      const nr = r + dr;
      const nc = c + dc;
      return (
        nr > 0 && nr < rows - 1 && nc > 0 && nc < cols - 1 && isWall(nr, nc)
      );
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [dr, dc] = options[Math.floor(random() * options.length)];
    open(r + dr / 2, c + dc / 2);
    open(r + dr, c + dc);
    stack.push([r + dr, c + dc]);
  }
  return cells;
}
