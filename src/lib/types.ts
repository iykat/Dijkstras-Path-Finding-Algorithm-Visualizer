/** What occupies a cell on the board. Stored as a byte per cell. */
export const Cell = {
  Empty: 0,
  Wall: 1,
  Weight: 2,
} as const;
export type Cell = (typeof Cell)[keyof typeof Cell];

/**
 * The board. Cells are addressed by a flat index `row * cols + col` so the
 * algorithms can use typed arrays for their bookkeeping.
 */
export interface Grid {
  rows: number;
  cols: number;
  cells: Uint8Array;
  start: number;
  end: number;
}

/** A directed edge to `to`, costing `cost` to traverse. */
export interface Edge {
  to: number;
  cost: number;
}

/**
 * Anything the algorithms can search: the grid, or a real road network.
 * Nodes are numbered 0..size-1.
 */
export interface SearchSpace {
  size: number;
  start: number;
  end: number;
  /** Edges leaving `node`. */
  neighbors: (node: number) => Edge[];
  /** Edges arriving at `node`, with `to` set to where they come from. */
  incoming: (node: number) => Edge[];
  /** A lower bound on the cost from `node` to `target` (never overestimates). */
  heuristic: (node: number, target: number) => number;
}

/**
 * A single observable step of a search:
 * - `frontier`: the node was discovered and queued for later exploration
 * - `visit`: the node was taken off the queue and expanded
 * `from` is the node it was reached from (-1 for a starting node).
 */
export interface SearchStep {
  kind: 'frontier' | 'visit';
  node: number;
  from: number;
}

/**
 * Algorithms are generators: they yield every step as it happens and return
 * the final path (start → end, inclusive) or an empty array if there is none.
 */
export type Search = Generator<SearchStep, number[], void>;

export type AlgorithmId =
  'dijkstra' | 'astar' | 'greedy' | 'bfs' | 'bidirectional' | 'dfs';

export interface Algorithm {
  id: AlgorithmId;
  name: string;
  description: string;
  /** Whether the algorithm takes edge costs (weights, distances) into account. */
  weighted: boolean;
  /** Whether the returned path is guaranteed to be the cheapest one. */
  optimal: boolean;
  search: (space: SearchSpace) => Search;
}
