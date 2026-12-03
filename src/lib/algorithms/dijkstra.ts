import {reconstructPath} from '../grid';
import {MinHeap} from '../heap';
import type {Search, SearchSpace} from '../types';

/**
 * Dijkstra's algorithm: always expands the cheapest node found so far, so the
 * first time it reaches the end it has found the cheapest path.
 */
export function* dijkstra(space: SearchSpace): Search {
  const distance = new Float64Array(space.size).fill(Infinity);
  const previous = new Int32Array(space.size).fill(-1);
  const settled = new Uint8Array(space.size);
  const queue = new MinHeap();

  distance[space.start] = 0;
  queue.push(space.start, 0);

  while (queue.size > 0) {
    const node = queue.pop()!;
    // The heap may hold stale entries for nodes we already settled more
    // cheaply; skip them.
    if (settled[node]) continue;
    settled[node] = 1;
    yield {kind: 'visit', node, from: previous[node]};
    if (node === space.end) return reconstructPath(previous, space.start, node);

    for (const {to, cost} of space.neighbors(node)) {
      if (settled[to]) continue;
      const candidate = distance[node] + cost;
      if (candidate < distance[to]) {
        const firstSeen = distance[to] === Infinity;
        distance[to] = candidate;
        previous[to] = node;
        queue.push(to, candidate);
        if (firstSeen) yield {kind: 'frontier', node: to, from: node};
      }
    }
  }
  return [];
}
