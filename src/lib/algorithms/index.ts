import type {Algorithm, AlgorithmId} from '../types';
import {astar} from './astar';
import {bfs} from './bfs';
import {bidirectional} from './bidirectional';
import {dfs} from './dfs';
import {dijkstra} from './dijkstra';
import {greedy} from './greedy';

export const ALGORITHMS: Algorithm[] = [
  {
    id: 'dijkstra',
    name: "Dijkstra's",
    description:
      'Expands outward from the start in order of total cost. The classic: cost-aware and always finds the cheapest path.',
    weighted: true,
    optimal: true,
    search: dijkstra,
  },
  {
    id: 'astar',
    name: 'A* Search',
    description:
      'Dijkstra plus a straight-line estimate of the distance left, so it heads towards the end. Cost-aware, always optimal and usually much faster.',
    weighted: true,
    optimal: true,
    search: astar,
  },
  {
    id: 'greedy',
    name: 'Greedy Best-First',
    description:
      'Always moves to whatever looks closest to the end, ignoring the cost so far. Fast, but the path can be far from the best.',
    weighted: false,
    optimal: false,
    search: greedy,
  },
  {
    id: 'bfs',
    name: 'Breadth-First',
    description:
      'Explores in rings of equal step count. Finds the route with the fewest steps, but ignores weights and distances.',
    weighted: false,
    optimal: true,
    search: bfs,
  },
  {
    id: 'bidirectional',
    name: 'Bidirectional BFS',
    description:
      'Runs breadth-first searches from both ends until they meet, covering roughly half the ground of a single BFS. Ignores weights and distances.',
    weighted: false,
    optimal: true,
    search: bidirectional,
  },
  {
    id: 'dfs',
    name: 'Depth-First',
    description:
      'Follows one direction as far as possible before backtracking. Finds a path, usually a long and winding one.',
    weighted: false,
    optimal: false,
    search: dfs,
  },
];

export const getAlgorithm = (id: AlgorithmId) =>
  ALGORITHMS.find(a => a.id === id) ?? ALGORITHMS[0];
