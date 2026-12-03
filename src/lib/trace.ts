import {getAlgorithm} from './algorithms';
import type {AlgorithmId, SearchSpace} from './types';

/** How a node is drawn while a run is on screen. */
export const Mark = {
  None: 0,
  Frontier: 1,
  Visited: 2,
  Path: 3,
} as const;
export type Mark = (typeof Mark)[keyof typeof Mark];

/**
 * A finished run, flattened into a timeline: search events followed by one
 * `Path` event per node on the path. The UI replays it by moving a cursor,
 * which makes pause, stepping backwards and scrubbing trivial.
 */
export interface Trace {
  algorithm: AlgorithmId;
  /** events[i] = (node << 2) | mark */
  events: Int32Array;
  /** parents[i] = the node events[i] was reached from, or -1. */
  parents: Int32Array;
  /** Index of the first path event. */
  searchLength: number;
  path: number[];
  visitedCount: number;
  /** Total cost of the path (grid steps, or metres on a map). */
  cost: number;
  durationMs: number;
}

function edgeCost(space: SearchSpace, from: number, to: number) {
  let best = Infinity;
  for (const edge of space.neighbors(from))
    if (edge.to === to && edge.cost < best) best = edge.cost;
  return best;
}

export function pathCostIn(space: SearchSpace, path: number[]) {
  let cost = 0;
  for (let i = 1; i < path.length; i++)
    cost += edgeCost(space, path[i - 1], path[i]);
  return cost;
}

export function runTrace(space: SearchSpace, algorithmId: AlgorithmId): Trace {
  const algorithm = getAlgorithm(algorithmId);
  const events: number[] = [];
  const parents: number[] = [];
  let visitedCount = 0;

  const startedAt = performance.now();
  const search = algorithm.search(space);
  let step = search.next();
  while (!step.done) {
    const {kind, node, from} = step.value;
    if (kind === 'visit') visitedCount++;
    events.push(
      (node << 2) | (kind === 'visit' ? Mark.Visited : Mark.Frontier),
    );
    parents.push(from);
    step = search.next();
  }
  const durationMs = performance.now() - startedAt;

  const path = step.value;
  const searchLength = events.length;
  path.forEach((node, i) => {
    events.push((node << 2) | Mark.Path);
    parents.push(i > 0 ? path[i - 1] : -1);
  });

  return {
    algorithm: algorithmId,
    events: Int32Array.from(events),
    parents: Int32Array.from(parents),
    searchLength,
    path,
    visitedCount,
    cost: pathCostIn(space, path),
    durationMs,
  };
}

export const eventNode = (event: number) => event >> 2;
export const eventMark = (event: number) => (event & 3) as Mark;

/** The mark of every node after the first `cursor` events have played. */
export function marksAt(trace: Trace, nodeCount: number, cursor: number) {
  const marks = new Uint8Array(nodeCount);
  const end = Math.min(cursor, trace.events.length);
  for (let i = 0; i < end; i++) {
    const event = trace.events[i];
    const node = event >> 2;
    const mark = event & 3;
    // A node only ever moves forward: frontier → visited → path.
    if (mark > marks[node]) marks[node] = mark;
  }
  return marks;
}
