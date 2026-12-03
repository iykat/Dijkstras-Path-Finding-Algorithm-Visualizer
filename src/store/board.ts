import {create} from 'zustand';
import {createGrid, gridSpace} from '../lib/grid';
import {getMaze, snapToRoom, type MazeId} from '../lib/mazes';
import {parseShareHash} from '../lib/share';
import {marksAt, runTrace} from '../lib/trace';
import {Cell, type AlgorithmId, type Grid} from '../lib/types';

import {type PlaybackRate, type PlayerState, type Status} from './player';

export type Tool = 'wall' | 'weight' | 'erase';
export type SizeId = 'small' | 'medium' | 'large';

/** Odd dimensions so mazes get a clean border. */
export const SIZES: Record<
  SizeId,
  {rows: number; cols: number; label: string}
> = {
  small: {rows: 15, cols: 25, label: 'Small'},
  medium: {rows: 21, cols: 45, label: 'Medium'},
  large: {rows: 29, cols: 63, label: 'Large'},
};

/**
 * Grid cells animate at a fixed rate per speed setting; the path is drawn at
 * most 30 cells per second so it stays readable.
 */
export const gridRate: PlaybackRate = (_trace, speed) => {
  const search = Math.round(8 * 1.75 ** (speed - 1));
  return {search, path: Math.min(search, 30)};
};

interface BoardState extends Grid, PlayerState {
  size: SizeId | null;
  algorithm: AlgorithmId;
  tool: Tool;
  /** Per-cell mark (see `Mark`) for the current cursor. */
  marks: Uint8Array;

  play: () => void;
  pause: () => void;
  clearBoard: () => void;

  setAlgorithm: (algorithm: AlgorithmId) => void;
  setTool: (tool: Tool) => void;
  setSize: (size: SizeId) => void;
  paint: (indices: number[], value: Cell) => void;
  moveEndpoint: (which: 'start' | 'end', index: number) => void;
  generateMaze: (maze: MazeId, random?: () => number) => void;
  loadGrid: (grid: Grid, algorithm?: AlgorithmId) => void;
}

const gridOf = (s: Grid): Grid => ({
  rows: s.rows,
  cols: s.cols,
  cells: s.cells,
  start: s.start,
  end: s.end,
});

const emptyRun = (cellCount: number) => ({
  status: 'idle' as Status,
  trace: null,
  cursor: 0,
  marks: new Uint8Array(cellCount),
});

/** A completed run shown in full, used to update results live while editing. */
function instantRun(grid: Grid, algorithm: AlgorithmId) {
  const trace = runTrace(gridSpace(grid), algorithm);
  const cursor = trace.events.length;
  return {
    status: 'done' as Status,
    trace,
    cursor,
    marks: marksAt(trace, grid.cells.length, cursor),
  };
}

function initialState() {
  const shared =
    typeof window === 'undefined' ? null : parseShareHash(window.location.hash);
  const size: SizeId =
    typeof window !== 'undefined' && window.innerWidth < 768
      ? 'small'
      : 'medium';
  const grid = shared?.grid ?? createGrid(SIZES[size].rows, SIZES[size].cols);
  return {
    ...grid,
    size: shared?.grid ? null : size,
    algorithm: shared?.algorithm ?? ('dijkstra' as AlgorithmId),
    tool: 'wall' as Tool,
    speed: 7,
    ...emptyRun(grid.cells.length),
  };
}

export const useBoard = create<BoardState>()((set, get) => {
  /**
   * Applies a change to the board. If a finished run is on screen it is
   * recomputed instantly, so results follow the edit; otherwise any partial
   * run is discarded.
   */
  const edit = (patch: Partial<Grid>) => {
    const state = get();
    const grid = {...gridOf(state), ...patch};
    const run =
      state.status === 'done'
        ? instantRun(grid, state.algorithm)
        : emptyRun(grid.cells.length);
    set({...patch, ...run});
  };

  const moveTo = (cursor: number, keepPlaying: boolean) => {
    const {trace, cells} = get();
    if (!trace) return;
    const clamped = Math.max(0, Math.min(cursor, trace.events.length));
    const finished = clamped === trace.events.length;
    set({
      cursor: clamped,
      marks: marksAt(trace, cells.length, clamped),
      status: finished ? 'done' : keepPlaying ? 'playing' : 'paused',
    });
  };

  /** Makes sure there is a trace to play or step through. */
  const ensureTrace = () => {
    const state = get();
    if (state.trace) return;
    set({
      trace: runTrace(gridSpace(gridOf(state)), state.algorithm),
      cursor: 0,
      marks: new Uint8Array(state.cells.length),
    });
  };

  return {
    ...initialState(),

    play: () => {
      const {status, trace, cursor} = get();
      if (status === 'done' && trace && cursor === trace.events.length) {
        // Replay from the beginning.
        set({cursor: 0, marks: new Uint8Array(get().cells.length)});
      }
      ensureTrace();
      set({status: 'playing'});
    },
    pause: () => {
      if (get().status === 'playing') set({status: 'paused'});
    },
    togglePlay: () =>
      get().status === 'playing' ? get().pause() : get().play(),
    seek: cursor => {
      ensureTrace();
      moveTo(cursor, false);
    },
    step: delta => {
      ensureTrace();
      moveTo(get().cursor + delta, false);
    },
    advanceTo: cursor => moveTo(cursor, true),
    clearPath: () => set(emptyRun(get().cells.length)),
    clearBoard: () => {
      const {cells} = get();
      set({cells: new Uint8Array(cells.length), ...emptyRun(cells.length)});
    },

    setAlgorithm: algorithm => {
      const state = get();
      if (state.status === 'done') {
        set({algorithm, ...instantRun(gridOf(state), algorithm)});
      } else {
        set({algorithm, ...emptyRun(state.cells.length)});
      }
    },
    setTool: tool => set({tool}),
    setSpeed: speed => set({speed}),
    setSize: size => {
      const {rows, cols} = SIZES[size];
      set({size, ...createGrid(rows, cols), ...emptyRun(rows * cols)});
    },

    paint: (indices, value) => {
      const {cells, start, end} = get();
      let next: Uint8Array | null = null;
      for (const i of indices) {
        if (i === start || i === end || cells[i] === value) continue;
        next ??= cells.slice();
        next[i] = value;
      }
      if (next) edit({cells: next});
    },
    moveEndpoint: (which, index) => {
      const state = get();
      const other = which === 'start' ? state.end : state.start;
      if (index === state[which] || index === other) return;
      let cells = state.cells;
      if (cells[index] !== Cell.Empty) {
        cells = cells.slice();
        cells[index] = Cell.Empty;
      }
      edit({[which]: index, cells});
    },
    generateMaze: (id, random = Math.random) => {
      const {rows, cols} = get();
      let {start, end} = get();
      const maze = getMaze(id);
      const cells = maze.generate(rows, cols, random);
      if (maze.perfect) {
        start = snapToRoom(rows, cols, start);
        end = snapToRoom(rows, cols, end);
        if (end === start) end = snapToRoom(rows, cols, rows * cols - 1);
      }
      cells[start] = Cell.Empty;
      cells[end] = Cell.Empty;
      set({cells, start, end, ...emptyRun(cells.length)});
    },
    loadGrid: (grid, algorithm) =>
      set({
        ...grid,
        size: null,
        algorithm: algorithm ?? get().algorithm,
        ...emptyRun(grid.cells.length),
      }),
  };
});

export const currentGrid = () => gridOf(useBoard.getState());
