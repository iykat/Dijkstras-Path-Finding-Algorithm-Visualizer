import type {SearchSpace} from '../types';
import {haversine, type LngLat} from './geo';
import type {OverpassResponse, Profile} from './overpass';

/**
 * A road network in compressed sparse row form. Node i sits at
 * (lng[i], lat[i]); its outgoing edges are outTo/outCost[outStart[i] ..
 * outStart[i+1]), and likewise for incoming edges. Costs are metres.
 */
export interface RoadGraph {
  size: number;
  lng: Float64Array;
  lat: Float64Array;
  outStart: Int32Array;
  outTo: Int32Array;
  outCost: Float32Array;
  inStart: Int32Array;
  inFrom: Int32Array;
  inCost: Float32Array;
  /** 1 for nodes in the largest connected piece of the network. */
  main: Uint8Array;
  edgeCount: number;
}

/** -1: one-way against the drawing direction, 1: with it, 0: two-way. */
function direction(tags: Record<string, string>, profile: Profile): -1 | 0 | 1 {
  if (profile === 'walk') return 0;
  const oneway = tags.oneway;
  if (oneway === '-1' || oneway === 'reverse') return -1;
  if (oneway === 'yes' || oneway === 'true' || oneway === '1') return 1;
  if (oneway === 'no') return 0;
  if (tags.junction === 'roundabout' || tags.junction === 'circular') return 1;
  if (tags.highway === 'motorway' || tags.highway === 'motorway_link') return 1;
  return 0;
}

function csr(size: number, from: number[], to: number[], cost: number[]) {
  const start = new Int32Array(size + 1);
  for (const f of from) start[f + 1]++;
  for (let i = 0; i < size; i++) start[i + 1] += start[i];
  const fill = start.slice(0, size);
  const targets = new Int32Array(from.length);
  const costs = new Float32Array(from.length);
  for (let e = 0; e < from.length; e++) {
    const slot = fill[from[e]]++;
    targets[slot] = to[e];
    costs[slot] = cost[e];
  }
  return {start, targets, costs};
}

/** Marks the largest weakly connected component. */
function largestComponent(size: number, from: number[], to: number[]) {
  const parent = Int32Array.from({length: size}, (_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (let e = 0; e < from.length; e++) {
    const a = find(from[e]);
    const b = find(to[e]);
    if (a !== b) parent[a] = b;
  }
  const counts = new Int32Array(size);
  let best = 0;
  for (let i = 0; i < size; i++) {
    const root = find(i);
    if (++counts[root] > counts[best]) best = root;
  }
  const main = new Uint8Array(size);
  for (let i = 0; i < size; i++) if (find(i) === best) main[i] = 1;
  return main;
}

export function buildRoadGraph(
  data: OverpassResponse,
  profile: Profile,
): RoadGraph {
  const coords = new Map<number, LngLat>();
  for (const el of data.elements)
    if (el.type === 'node') coords.set(el.id, [el.lon, el.lat]);

  // Only keep OSM nodes that are part of a usable way, renumbered 0..n-1.
  const index = new Map<number, number>();
  const lng: number[] = [];
  const lat: number[] = [];
  const nodeIndex = (osmId: number) => {
    let i = index.get(osmId);
    if (i === undefined) {
      const [x, y] = coords.get(osmId)!;
      i = lng.length;
      index.set(osmId, i);
      lng.push(x);
      lat.push(y);
    }
    return i;
  };

  const from: number[] = [];
  const to: number[] = [];
  const cost: number[] = [];
  for (const el of data.elements) {
    if (el.type !== 'way' || el.nodes.length < 2) continue;
    const dir = direction(el.tags ?? {}, profile);
    for (let k = 1; k < el.nodes.length; k++) {
      const aId = el.nodes[k - 1];
      const bId = el.nodes[k];
      if (!coords.has(aId) || !coords.has(bId) || aId === bId) continue;
      const a = nodeIndex(aId);
      const b = nodeIndex(bId);
      const metres = haversine(lng[a], lat[a], lng[b], lat[b]);
      if (dir >= 0) {
        from.push(a);
        to.push(b);
        cost.push(metres);
      }
      if (dir <= 0) {
        from.push(b);
        to.push(a);
        cost.push(metres);
      }
    }
  }

  const size = lng.length;
  const out = csr(size, from, to, cost);
  const inc = csr(size, to, from, cost);
  return {
    size,
    lng: Float64Array.from(lng),
    lat: Float64Array.from(lat),
    outStart: out.start,
    outTo: out.targets,
    outCost: out.costs,
    inStart: inc.start,
    inFrom: inc.targets,
    inCost: inc.costs,
    main: largestComponent(size, from, to),
    edgeCount: from.length,
  };
}

/** Closest node in the main component, or -1 for an empty graph. */
export function nearestNode(graph: RoadGraph, [lng, lat]: LngLat): number {
  // Equirectangular approximation is plenty for ranking nearby points.
  const k = Math.cos((lat * Math.PI) / 180);
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < graph.size; i++) {
    if (!graph.main[i]) continue;
    const dx = (graph.lng[i] - lng) * k;
    const dy = graph.lat[i] - lat;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

export const nodePosition = (graph: RoadGraph, node: number): LngLat => [
  graph.lng[node],
  graph.lat[node],
];

export function roadSpace(
  graph: RoadGraph,
  start: number,
  end: number,
): SearchSpace {
  const {lng, lat} = graph;
  return {
    size: graph.size,
    start,
    end,
    neighbors: node => {
      const edges = [];
      for (let e = graph.outStart[node]; e < graph.outStart[node + 1]; e++)
        edges.push({to: graph.outTo[e], cost: graph.outCost[e]});
      return edges;
    },
    incoming: node => {
      const edges = [];
      for (let e = graph.inStart[node]; e < graph.inStart[node + 1]; e++)
        edges.push({to: graph.inFrom[e], cost: graph.inCost[e]});
      return edges;
    },
    // Straight-line distance never exceeds the road distance. The tiny
    // discount absorbs float32 rounding in the stored edge lengths.
    heuristic: (node, target) =>
      haversine(lng[node], lat[node], lng[target], lat[target]) * 0.9999,
  };
}
