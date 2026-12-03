import {reconstructPath} from '../grid';
import {MinHeap} from '../heap';
import type {Search, SearchSpace} from '../types';

/**
 * Greedy best-first search: always heads for whichever discovered node looks
 * closest to the end, ignoring how much it cost to get there. Very fast on
 * open boards, but neither weight-aware nor guaranteed to find the best path.
 */
export function* greedy(space: SearchSpace): Search {
  const previous = new Int32Array(space.size).fill(-1);
  const seen = new Uint8Array(space.size);
  const queue = new MinHeap();
  const h = (node: number) => space.heuristic(node, space.end);

  seen[space.start] = 1;
  queue.push(space.start, h(space.start));

  while (queue.size > 0) {
    const node = queue.pop()!;
    yield {kind: 'visit', node, from: previous[node]};
    if (node === space.end) return reconstructPath(previous, space.start, node);

    for (const {to} of space.neighbors(node)) {
      if (seen[to]) continue;
      seen[to] = 1;
      previous[to] = node;
      queue.push(to, h(to));
      yield {kind: 'frontier', node: to, from: node};
    }
  }
  return [];
}
