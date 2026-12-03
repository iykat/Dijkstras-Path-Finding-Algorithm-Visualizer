# Pathfinding Visualizer

Interactive visualizer for grid pathfinding algorithms. Draw walls and weights,
generate mazes, then watch each algorithm explore the board step by step.

## Features

- **Six algorithms:** Dijkstra's, A\*, greedy best-first, breadth-first,
  bidirectional BFS and depth-first.
- **Weights:** weight cells cost 5× a normal step. Dijkstra's and A\* route
  around them, the others treat them as normal cells.
- **Maze generators:** recursive division, randomised DFS, randomised Prim's,
  plus random walls and random weights.
- **Playback controls:** play, pause, step forwards and backwards, scrub the
  timeline, change the speed.
- **Live results:** once a run has finished, editing the board, moving the
  start or end, or switching algorithm updates the result instantly.
- **Stats:** cells visited, path length, path cost and compute time.
- **Shareable boards:** the board and algorithm are encoded in the URL. No
  server needed.
- Works with mouse and touch. Keyboard shortcuts: <kbd>Space</kbd> play/pause,
  <kbd>←</kbd>/<kbd>→</kbd> step, <kbd>C</kbd> clear path, <kbd>W</kbd>
  <kbd>E</kbd> <kbd>X</kbd> switch tool.

## Tech stack

- [React 19](https://react.dev) + TypeScript, built with [Vite](https://vite.dev)
- [Tailwind CSS v4](https://tailwindcss.com) for styling,
  [Lucide](https://lucide.dev) for icons
- [Zustand](https://zustand.docs.pmnd.rs) for state
- [Vitest](https://vitest.dev) for tests, ESLint and Prettier for code quality

## Getting started

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
```

```bash
npm run dev
```

| Script              | What it does                    |
| ------------------- | ------------------------------- |
| `npm run dev`       | Start the dev server            |
| `npm run build`     | Typecheck and build to `dist/`  |
| `npm run preview`   | Serve the production build      |
| `npm test`          | Run the unit tests              |
| `npm run lint`      | Lint with ESLint                |
| `npm run typecheck` | Typecheck without building      |
| `npm run format`    | Format everything with Prettier |

## How it works

```
src/
├── lib/                 Pure TypeScript, no React
│   ├── algorithms/      One generator per algorithm, plus the registry
│   ├── mazes/           Maze generators
│   ├── grid.ts          Board model and helpers
│   ├── heap.ts          Binary min-heap used by Dijkstra, A* and greedy
│   ├── trace.ts         Turns a search into a replayable timeline
│   └── share.ts         Encodes boards into the URL
├── store/board.ts       Zustand store: board, run state and actions
├── hooks/               Playback loop and keyboard shortcuts
└── components/          UI
```

The board is a flat `Uint8Array` (one byte per cell). Each algorithm is a
generator that yields a `frontier` or `visit` step as it works and returns the
final path. `runTrace` runs it to completion and records every step in a
timeline. The UI then only moves a cursor along that timeline, which makes
pausing, stepping backwards and scrubbing straightforward.

Every cell subscribes to the store for a single number describing how it should
look, so each animation frame only re-renders the cells that changed.

The tests check each algorithm against a deliberately naive reference solver on
hundreds of random boards. They also check that every maze generator connects
all of its rooms.
