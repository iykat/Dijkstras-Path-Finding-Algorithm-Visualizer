import {describe, expect, it} from 'vitest';
import {gridSpace, neighbors, pathCost} from '../grid';
import {parseGrid, randomGrid, referenceCost, seeded} from '../testUtils';
import {runTrace} from '../trace';
import type {Grid} from '../types';
import {ALGORITHMS} from './index';

function expectValidPath(grid: Grid, path: number[]) {
  expect(path[0]).toBe(grid.start);
  expect(path[path.length - 1]).toBe(grid.end);
  for (let i = 1; i < path.length; i++) {
    expect(neighbors(grid, path[i - 1])).toContain(path[i]);
  }
  expect(new Set(path).size).toBe(path.length);
}

describe.each(ALGORITHMS)('$name', algorithm => {
  it('finds a path on an open board', () => {
    const grid = parseGrid(`
      .........
      .S.....E.
      .........
    `);
    const {path} = runTrace(gridSpace(grid), algorithm.id);
    expectValidPath(grid, path);
  });

  it('routes around walls', () => {
    const grid = parseGrid(`
      S.#....
      ..#.##.
      ..#..#.
      .....#E
    `);
    const {path} = runTrace(gridSpace(grid), algorithm.id);
    expectValidPath(grid, path);
  });

  it('returns no path when the end is walled off', () => {
    const grid = parseGrid(`
      S...#..
      ....#E.
      ....#..
    `);
    const trace = runTrace(gridSpace(grid), algorithm.id);
    expect(trace.path).toEqual([]);
    expect(trace.searchLength).toBe(trace.events.length);
  });

  it('produces valid paths on random boards', () => {
    const random = seeded(42);
    for (let round = 0; round < 150; round++) {
      const grid = randomGrid(random);
      const {path} = runTrace(gridSpace(grid), algorithm.id);
      const reachable = referenceCost(grid) !== Infinity;
      expect(path.length > 0).toBe(reachable);
      if (reachable) expectValidPath(grid, path);
    }
  });

  it('never visits a cell twice', () => {
    const grid = randomGrid(seeded(7), 15, 20);
    const trace = runTrace(gridSpace(grid), algorithm.id);
    const visits = Array.from(trace.events.slice(0, trace.searchLength))
      .filter(e => (e & 3) === 2)
      .map(e => e >> 2);
    expect(new Set(visits).size).toBe(visits.length);
  });
});

describe('optimality', () => {
  const weighted = ALGORITHMS.filter(a => a.weighted && a.optimal);
  const unweighted = ALGORITHMS.filter(a => !a.weighted && a.optimal);

  it.each(weighted)('$name finds the cheapest path', algorithm => {
    const random = seeded(1234);
    for (let round = 0; round < 200; round++) {
      const grid = randomGrid(random);
      const expected = referenceCost(grid);
      if (expected === Infinity) continue;
      const {path} = runTrace(gridSpace(grid), algorithm.id);
      expect(pathCost(grid, path)).toBe(expected);
    }
  });

  it.each(unweighted)('$name finds the path with fewest steps', algorithm => {
    const random = seeded(99);
    for (let round = 0; round < 200; round++) {
      const grid = randomGrid(random);
      const expected = referenceCost(grid, true);
      if (expected === Infinity) continue;
      const {path} = runTrace(gridSpace(grid), algorithm.id);
      expect(path.length - 1).toBe(expected);
    }
  });

  it('Dijkstra prefers a longer route over a heavy one', () => {
    const grid = parseGrid(`
      .....
      S.w.E
      .....
    `);
    const {path, cost} = runTrace(gridSpace(grid), 'dijkstra');
    expect(cost).toBe(6);
    expect(path).not.toContain(grid.cols + 2);
  });
});
