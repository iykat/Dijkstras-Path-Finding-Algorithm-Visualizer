import {describe, expect, it} from 'vitest';
import {ALGORITHMS} from '../algorithms';
import {seeded} from '../testUtils';
import {runTrace} from '../trace';
import type {SearchSpace} from '../types';
import {boundsAround, distance, haversine} from './geo';
import {
  buildQuery,
  type OverpassElement,
  type OverpassResponse,
} from './overpass';
import {
  buildRoadGraph,
  nearestNode,
  nodePosition,
  roadSpace,
} from './roadGraph';

/**
 * A synthetic city: a jittered street grid around (2.35, 48.85) with random
 * one-way streets and missing blocks, plus a small disconnected island.
 */
function syntheticCity(seed: number, rows = 9, cols = 11): OverpassResponse {
  const random = seeded(seed);
  const elements: OverpassElement[] = [];
  const id = (r: number, c: number) => 1000 + r * cols + c;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      elements.push({
        type: 'node',
        id: id(r, c),
        lat: 48.85 + r * 0.0009 + (random() - 0.5) * 0.0003,
        lon: 2.35 + c * 0.0013 + (random() - 0.5) * 0.0004,
      });
  let way = 1;
  const oneway = () => {
    const roll = random();
    return roll < 0.2 ? 'yes' : roll < 0.3 ? '-1' : 'no';
  };
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols && random() > 0.1)
        elements.push({
          type: 'way',
          id: way++,
          nodes: [id(r, c), id(r, c + 1)],
          tags: {highway: 'residential', oneway: oneway()},
        });
      if (r + 1 < rows && random() > 0.1)
        elements.push({
          type: 'way',
          id: way++,
          nodes: [id(r, c), id(r + 1, c)],
          tags: {highway: 'residential', oneway: oneway()},
        });
    }
  // Island far off to the side.
  elements.push(
    {type: 'node', id: 1, lat: 48.86, lon: 2.4},
    {type: 'node', id: 2, lat: 48.861, lon: 2.4},
    {type: 'way', id: way, nodes: [1, 2], tags: {highway: 'service'}},
  );
  return {elements};
}

/** Bellman-Ford style reference on any search space. */
function referenceCost(space: SearchSpace) {
  const dist = new Array(space.size).fill(Infinity);
  dist[space.start] = 0;
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < space.size; i++) {
      if (dist[i] === Infinity) continue;
      for (const {to, cost} of space.neighbors(i))
        if (dist[i] + cost < dist[to] - 1e-9) {
          dist[to] = dist[i] + cost;
          changed = true;
        }
    }
  }
  return dist[space.end];
}

describe('geo', () => {
  it('measures distances', () => {
    // Paris → London is about 344 km.
    expect(haversine(2.3522, 48.8566, -0.1276, 51.5072) / 1000).toBeCloseTo(
      343.6,
      0,
    );
  });

  it('pads bounding boxes by roughly the requested distance', () => {
    const box = boundsAround([[2.35, 48.85]], 1000);
    expect(distance([box.west, 48.85], [2.35, 48.85])).toBeCloseTo(1000, -1);
    expect(distance([2.35, box.north], [2.35, 48.85])).toBeCloseTo(1000, -1);
  });
});

describe('buildQuery', () => {
  it('uses south,west,north,east order and the right road types', () => {
    const box = {west: 2.3, south: 48.8, east: 2.4, north: 48.9};
    const drive = buildQuery(box, 'drive');
    expect(drive).toContain('(48.800000,2.300000,48.900000,2.400000)');
    expect(drive).toContain('motorway');
    expect(drive).not.toContain('footway');
    expect(buildQuery(box, 'walk')).toContain('footway');
  });
});

describe('buildRoadGraph', () => {
  it('respects one-way streets when driving but not when walking', () => {
    const data: OverpassResponse = {
      elements: [
        {type: 'node', id: 1, lat: 0, lon: 0},
        {type: 'node', id: 2, lat: 0, lon: 0.001},
        {type: 'node', id: 3, lat: 0, lon: 0.002},
        {
          type: 'way',
          id: 1,
          nodes: [1, 2],
          tags: {highway: 'primary', oneway: 'yes'},
        },
        {
          type: 'way',
          id: 2,
          nodes: [2, 3],
          tags: {highway: 'primary', oneway: '-1'},
        },
      ],
    };
    const drive = buildRoadGraph(data, 'drive');
    expect(drive.size).toBe(3);
    expect(drive.edgeCount).toBe(2);
    const space = roadSpace(drive, 0, 2);
    expect(space.neighbors(0).map(e => e.to)).toEqual([1]);
    expect(space.neighbors(1)).toEqual([]);
    expect(space.neighbors(2).map(e => e.to)).toEqual([1]);
    expect(
      space
        .incoming(1)
        .map(e => e.to)
        .sort(),
    ).toEqual([0, 2]);
    expect(space.neighbors(0)[0].cost).toBeCloseTo(111.3, 0);

    expect(buildRoadGraph(data, 'walk').edgeCount).toBe(4);
  });

  it('snaps to the main network, not to an island', () => {
    const graph = buildRoadGraph(syntheticCity(1), 'drive');
    const node = nearestNode(graph, [2.4, 48.86]);
    expect(graph.main[node]).toBe(1);
    expect(nodePosition(graph, node)[0]).toBeLessThan(2.4);
  });
});

describe('algorithms on road networks', () => {
  const optimalWeighted = ALGORITHMS.filter(a => a.weighted && a.optimal);

  it.each(optimalWeighted)('$name finds the shortest route', algorithm => {
    for (let seed = 1; seed <= 25; seed++) {
      const graph = buildRoadGraph(syntheticCity(seed), 'drive');
      const random = seeded(seed * 31);
      const pick = () => {
        let n;
        do n = Math.floor(random() * graph.size);
        while (!graph.main[n]);
        return n;
      };
      const space = roadSpace(graph, pick(), pick());
      const expected = referenceCost(space);
      const trace = runTrace(space, algorithm.id);
      if (expected === Infinity) expect(trace.path).toEqual([]);
      else expect(trace.cost).toBeCloseTo(expected, 3);
    }
  });

  it.each(ALGORITHMS)(
    '$name only uses real, correctly directed roads',
    algorithm => {
      for (let seed = 1; seed <= 25; seed++) {
        const graph = buildRoadGraph(syntheticCity(seed), 'drive');
        const space = roadSpace(graph, 0, graph.size - 3);
        const {path} = runTrace(space, algorithm.id);
        const reachable = referenceCost(space) !== Infinity;
        expect(path.length > 0).toBe(reachable);
        for (let i = 1; i < path.length; i++)
          expect(space.neighbors(path[i - 1]).map(e => e.to)).toContain(
            path[i],
          );
      }
    },
  );
});
