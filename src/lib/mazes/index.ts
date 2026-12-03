import {Cell} from '../types';
import {backtracker} from './backtracker';
import {prim} from './prim';
import {recursiveDivision} from './recursiveDivision';

export type Random = () => number;

export type MazeId =
  | 'recursive-division'
  | 'backtracker'
  | 'prim'
  | 'random-walls'
  | 'random-weights';

export interface Maze {
  id: MazeId;
  name: string;
  /**
   * Perfect mazes put open cells only on odd rows/columns, all of them
   * connected. Start and end are snapped onto those cells.
   */
  perfect: boolean;
  generate: (rows: number, cols: number, random: Random) => Uint8Array;
}

function scatter(rows: number, cols: number, random: Random, value: Cell) {
  const cells = new Uint8Array(rows * cols);
  for (let i = 0; i < cells.length; i++) {
    if (random() < 0.28) cells[i] = value;
  }
  return cells;
}

export const MAZES: Maze[] = [
  {
    id: 'recursive-division',
    name: 'Division maze',
    perfect: true,
    generate: recursiveDivision,
  },
  {
    id: 'backtracker',
    name: 'DFS maze',
    perfect: true,
    generate: backtracker,
  },
  {id: 'prim', name: "Prim's maze", perfect: true, generate: prim},
  {
    id: 'random-walls',
    name: 'Random walls',
    perfect: false,
    generate: (rows, cols, random) => scatter(rows, cols, random, Cell.Wall),
  },
  {
    id: 'random-weights',
    name: 'Random weights',
    perfect: false,
    generate: (rows, cols, random) => scatter(rows, cols, random, Cell.Weight),
  },
];

export const getMaze = (id: MazeId) => MAZES.find(m => m.id === id) ?? MAZES[0];

/** Nearest cell with odd row and column, i.e. a room in a perfect maze. */
export function snapToRoom(rows: number, cols: number, index: number) {
  const snap = (value: number, size: number) => {
    if (value % 2 === 1) return value;
    return value + 1 <= size - 2 ? value + 1 : value - 1;
  };
  const row = snap(Math.floor(index / cols), rows);
  const col = snap(index % cols, cols);
  return row * cols + col;
}
