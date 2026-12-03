import {reconstructPath} from '../grid';
import type {Search, SearchSpace} from '../types';

/**
 * Depth-first search: follows one direction as far as it can before
 * backtracking. It finds *a* path, usually a long and winding one.
 */
export function* dfs(space: SearchSpace): Search {
  const previous = new Int32Array(space.size).fill(-1);
  const visited = new Uint8Array(space.size);
  const queued = new Uint8Array(space.size);
  // Stack of [node, parent] pairs.
  const stack: [number, number][] = [[space.start, -1]];

  while (stack.length > 0) {
    const [node, parent] = stack.pop()!;
    if (visited[node]) continue;
    visited[node] = 1;
    previous[node] = parent;
    yield {kind: 'visit', node, from: parent};
    if (node === space.end) return reconstructPath(previous, space.start, node);

    // Push in reverse so the first neighbour is explored first.
    const edges = space.neighbors(node).reverse();
    for (const {to} of edges) {
      if (visited[to]) continue;
      stack.push([to, node]);
      if (!queued[to]) {
        queued[to] = 1;
        yield {kind: 'frontier', node: to, from: node};
      }
    }
  }
  return [];
}
