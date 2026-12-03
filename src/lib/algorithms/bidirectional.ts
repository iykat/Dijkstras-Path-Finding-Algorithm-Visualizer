import type {Search, SearchSpace} from '../types';

/**
 * Bidirectional BFS: runs two breadth-first searches, one forwards from the
 * start and one backwards from the end, and stops when they meet. Each side
 * only covers about half the distance, so it usually explores far fewer
 * nodes than a single BFS. Ignores costs.
 */
export function* bidirectional(space: SearchSpace): Search {
  const {size, start, end} = space;
  if (start === end) return [start];

  // Per side: distance (-1 = unseen), predecessor and the current level.
  // Side 0 follows edges forwards, side 1 follows them backwards so the
  // result also respects one-way streets.
  const dist = [new Int32Array(size).fill(-1), new Int32Array(size).fill(-1)];
  const prev = [new Int32Array(size).fill(-1), new Int32Array(size).fill(-1)];
  const expand = [space.neighbors, space.incoming];
  const frontiers: number[][] = [[start], [end]];
  dist[0][start] = 0;
  dist[1][end] = 0;

  while (frontiers[0].length > 0 && frontiers[1].length > 0) {
    // Expand the smaller side by one full level.
    const side = frontiers[0].length <= frontiers[1].length ? 0 : 1;
    const other = 1 - side;
    const nextLevel: number[] = [];
    let meet = -1;
    let best = Infinity;

    for (const node of frontiers[side]) {
      yield {kind: 'visit', node, from: prev[side][node]};
      for (const {to} of expand[side](node)) {
        if (dist[side][to] !== -1) continue;
        dist[side][to] = dist[side][node] + 1;
        prev[side][to] = node;
        nextLevel.push(to);
        yield {kind: 'frontier', node: to, from: node};
        if (dist[other][to] !== -1) {
          const total = dist[side][to] + dist[other][to];
          if (total < best) {
            best = total;
            meet = to;
          }
        }
      }
    }

    // Finishing the whole level before stopping guarantees the meeting point
    // we keep is on a shortest path.
    if (meet !== -1) {
      const path: number[] = [];
      for (let n = meet; n !== -1; n = prev[0][n]) path.push(n);
      path.reverse();
      for (let n = prev[1][meet]; n !== -1; n = prev[1][n]) path.push(n);
      return path;
    }
    frontiers[side] = nextLevel;
  }
  return [];
}
