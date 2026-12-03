import {reconstructPath} from '../grid';
import type {Search, SearchSpace} from '../types';

/**
 * Breadth-first search: explores in rings of equal step count, so it finds
 * the path with the fewest steps. It ignores costs.
 */
export function* bfs(space: SearchSpace): Search {
  const previous = new Int32Array(space.size).fill(-1);
  const seen = new Uint8Array(space.size);
  const queue = new Int32Array(space.size);
  let head = 0;
  let tail = 0;

  seen[space.start] = 1;
  queue[tail++] = space.start;

  while (head < tail) {
    const node = queue[head++];
    yield {kind: 'visit', node, from: previous[node]};
    if (node === space.end) return reconstructPath(previous, space.start, node);

    for (const {to} of space.neighbors(node)) {
      if (seen[to]) continue;
      seen[to] = 1;
      previous[to] = node;
      queue[tail++] = to;
      yield {kind: 'frontier', node: to, from: node};
    }
  }
  return [];
}
