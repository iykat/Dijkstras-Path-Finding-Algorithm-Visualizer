import {describe, expect, it} from 'vitest';
import {MinHeap} from './heap';
import {buildShareHash, decodeGrid, encodeGrid, parseShareHash} from './share';
import {randomGrid, seeded} from './testUtils';
import {gridSpace} from './grid';
import {Mark, marksAt, runTrace} from './trace';

describe('MinHeap', () => {
  it('pops in priority order, then tie-breaker, then insertion order', () => {
    const heap = new MinHeap();
    heap.push(1, 5);
    heap.push(2, 1, 3);
    heap.push(3, 1, 2);
    heap.push(4, 9);
    heap.push(5, 1, 2);
    const order = [];
    while (heap.size) order.push(heap.pop());
    expect(order).toEqual([3, 5, 2, 1, 4]);
  });

  it('sorts random input', () => {
    const random = seeded(3);
    const heap = new MinHeap();
    const values = Array.from({length: 500}, () => Math.floor(random() * 100));
    values.forEach((v, i) => heap.push(i, v));
    const popped = [];
    while (heap.size) popped.push(values[heap.pop()!]);
    expect(popped).toEqual([...values].sort((a, b) => a - b));
  });
});

describe('share', () => {
  it('round-trips a board', () => {
    const grid = randomGrid(seeded(11), 21, 45);
    expect(decodeGrid(encodeGrid(grid))).toEqual(grid);
  });

  it('parses the hash including the algorithm', () => {
    const grid = randomGrid(seeded(12));
    const parsed = parseShareHash(buildShareHash(grid, 'astar'));
    expect(parsed.algorithm).toBe('astar');
    expect(parsed.grid).toEqual(grid);
  });

  it('rejects garbage', () => {
    expect(decodeGrid('not-a-board')).toBeNull();
    expect(parseShareHash('#a=nope&g=%%%')).toEqual({
      grid: null,
      algorithm: null,
    });
  });
});

describe('marksAt', () => {
  it('replays the timeline up to the cursor', () => {
    const grid = randomGrid(seeded(4));
    const trace = runTrace(gridSpace(grid), 'bfs');
    const size = grid.cells.length;

    expect(marksAt(trace, size, 0).every(m => m === Mark.None)).toBe(true);

    const end = marksAt(trace, size, trace.events.length);
    for (const node of trace.path) expect(end[node]).toBe(Mark.Path);
  });
});
