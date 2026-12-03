import {Cell, type Grid, type SearchSpace} from './types';

/** Cost of stepping onto a weight cell. Every other cell costs 1. */
export const WEIGHT_COST = 5;

export const toIndex = (grid: Pick<Grid, 'cols'>, row: number, col: number) =>
  row * grid.cols + col;

export const toRowCol = (grid: Pick<Grid, 'cols'>, index: number) => ({
  row: Math.floor(index / grid.cols),
  col: index % grid.cols,
});

/** Creates an empty board with start and end on the middle row. */
export function createGrid(rows: number, cols: number): Grid {
  const mid = Math.floor(rows / 2);
  return {
    rows,
    cols,
    cells: new Uint8Array(rows * cols),
    start: mid * cols + Math.floor(cols / 4),
    end: mid * cols + Math.floor((cols * 3) / 4),
  };
}

/** Cost of moving onto `index`. */
export const stepCost = (grid: Grid, index: number) =>
  grid.cells[index] === Cell.Weight ? WEIGHT_COST : 1;

/**
 * Walkable orthogonal neighbours of `index`, in a fixed order
 * (up, right, down, left) so every algorithm is deterministic.
 */
export function neighbors(grid: Grid, index: number): number[] {
  const {rows, cols, cells} = grid;
  const row = Math.floor(index / cols);
  const col = index % cols;
  const result: number[] = [];
  if (row > 0 && cells[index - cols] !== Cell.Wall) result.push(index - cols);
  if (col < cols - 1 && cells[index + 1] !== Cell.Wall) result.push(index + 1);
  if (row < rows - 1 && cells[index + cols] !== Cell.Wall)
    result.push(index + cols);
  if (col > 0 && cells[index - 1] !== Cell.Wall) result.push(index - 1);
  return result;
}

export function manhattan(grid: Grid, a: number, b: number): number {
  const cols = grid.cols;
  return (
    Math.abs(Math.floor(a / cols) - Math.floor(b / cols)) +
    Math.abs((a % cols) - (b % cols))
  );
}

/** Walks a predecessor array back from `end`. Returns [] if unreachable. */
export function reconstructPath(
  previous: Int32Array,
  start: number,
  end: number,
): number[] {
  const path: number[] = [];
  let current = end;
  while (current !== -1) {
    path.push(current);
    if (current === start) return path.reverse();
    current = previous[current];
  }
  return [];
}

/** Total cost of a path, i.e. the sum of the cost of every cell after start. */
export function pathCost(grid: Grid, path: number[]): number {
  let cost = 0;
  for (let i = 1; i < path.length; i++) cost += stepCost(grid, path[i]);
  return cost;
}

export const cloneGrid = (grid: Grid): Grid => ({
  ...grid,
  cells: grid.cells.slice(),
});

/** Exposes a grid as a search space: moving onto a cell costs its step cost. */
export function gridSpace(grid: Grid): SearchSpace {
  return {
    size: grid.rows * grid.cols,
    start: grid.start,
    end: grid.end,
    neighbors: node =>
      neighbors(grid, node).map(to => ({to, cost: stepCost(grid, to)})),
    // Entering `node` costs the same from every side.
    incoming: node => {
      const cost = stepCost(grid, node);
      return neighbors(grid, node).map(to => ({to, cost}));
    },
    heuristic: (node, target) => manhattan(grid, node, target),
  };
}
