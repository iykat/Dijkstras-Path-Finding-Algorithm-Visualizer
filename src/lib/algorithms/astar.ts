import {reconstructPath} from '../grid';
import {MinHeap} from '../heap';
import type {Search, SearchSpace} from '../types';

/**
 * A* search: like Dijkstra, but orders the queue by `cost so far + estimated
 * cost to the end`. As long as the estimate never overestimates (Manhattan
 * distance on the grid, straight-line distance on a map), the result is still
 * optimal.
 */
export function* astar(space: SearchSpace): Search {
  const cost = new Float64Array(space.size).fill(Infinity);
  const previous = new Int32Array(space.size).fill(-1);
  const closed = new Uint8Array(space.size);
  const queue = new MinHeap();
  const h = (node: number) => space.heuristic(node, space.end);

  cost[space.start] = 0;
  queue.push(space.start, h(space.start), h(space.start));

  while (queue.size > 0) {
    const node = queue.pop()!;
    if (closed[node]) continue;
    closed[node] = 1;
    yield {kind: 'visit', node, from: previous[node]};
    if (node === space.end) return reconstructPath(previous, space.start, node);

    for (const edge of space.neighbors(node)) {
      const next = edge.to;
      if (closed[next]) continue;
      const candidate = cost[node] + edge.cost;
      if (candidate < cost[next]) {
        const firstSeen = cost[next] === Infinity;
        cost[next] = candidate;
        previous[next] = node;
        // Break ties towards nodes closer to the goal: same result, far less
        // wasted exploration on open boards.
        queue.push(next, candidate + h(next), h(next));
        if (firstSeen) yield {kind: 'frontier', node: next, from: node};
      }
    }
  }
  return [];
}
