import {describe, expect, it} from 'vitest';
import {createGrid, neighbors} from '../grid';
import {seeded} from '../testUtils';
import {Cell} from '../types';
import {MAZES, snapToRoom} from './index';

const ROWS = 21;
const COLS = 31;

describe.each(MAZES.filter(m => m.perfect))('$name', maze => {
  it('walls the border and connects every room', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const cells = maze.generate(ROWS, COLS, seeded(seed));
      const grid = {...createGrid(ROWS, COLS), cells};

      for (let c = 0; c < COLS; c++) {
        expect(cells[c]).toBe(Cell.Wall);
        expect(cells[(ROWS - 1) * COLS + c]).toBe(Cell.Wall);
      }

      // Flood fill from the first room; every odd/odd cell must be reached.
      const seen = new Set([COLS + 1]);
      const queue = [COLS + 1];
      while (queue.length) {
        for (const n of neighbors(grid, queue.pop()!)) {
          if (!seen.has(n)) {
            seen.add(n);
            queue.push(n);
          }
        }
      }
      for (let r = 1; r < ROWS; r += 2) {
        for (let c = 1; c < COLS; c += 2) {
          expect(seen.has(r * COLS + c)).toBe(true);
        }
      }
    }
  });

  it('is deterministic for a given random source', () => {
    expect(maze.generate(ROWS, COLS, seeded(5))).toEqual(
      maze.generate(ROWS, COLS, seeded(5)),
    );
  });
});

describe('snapToRoom', () => {
  it('moves cells onto odd rows and columns inside the border', () => {
    for (let i = 0; i < ROWS * COLS; i++) {
      const snapped = snapToRoom(ROWS, COLS, i);
      const r = Math.floor(snapped / COLS);
      const c = snapped % COLS;
      expect(r % 2).toBe(1);
      expect(c % 2).toBe(1);
      expect(r).toBeLessThan(ROWS - 1);
      expect(c).toBeLessThan(COLS - 1);
    }
  });
});
