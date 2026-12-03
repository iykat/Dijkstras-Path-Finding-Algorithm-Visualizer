# Pathfinding Visualizer

Interactive visualizer for pathfinding algorithms, in two modes:

- **City map:** pick a start and destination anywhere in the world and watch
  the algorithm explore the real street network on a 3D map, then fly the
  camera along the route it found.
- **Grid:** draw walls and weights, generate mazes, and step through each
  algorithm cell by cell.

## City map

- Real roads from [OpenStreetMap](https://www.openstreetmap.org), downloaded
  live through the [Overpass API](https://overpass-api.de) for the area around
  your route. One-way streets are respected when driving.
- 3D map rendered with [MapLibre GL](https://maplibre.org) using
  [OpenFreeMap](https://openfreemap.org) tiles, with extruded buildings.
- The search is drawn with [deck.gl](https://deck.gl): explored streets, a
  glowing wavefront, the queue of intersections still to visit, and the final
  route. Each frame only moves a GPU filter along a precomputed timeline, so
  playback stays smooth on networks with tens of thousands of intersections.
- Click the map or search for a place (via [Photon](https://photon.komoot.io))
  to set points, or drag the markers. Drive or walk.
- Live stats: intersections explored, share of the network searched, route
  length and an estimated travel time.
- **Fly the route:** a chase camera follows the route through the city.
- Routes are shareable by link. No API keys or backend needed.

## Grid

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
- [MapLibre GL](https://maplibre.org) and [deck.gl](https://deck.gl) for the
  3D city map (lazy-loaded, so the grid view stays light)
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
│   ├── map/             Road graphs from OpenStreetMap, geocoding, geo maths
│   ├── mazes/           Maze generators
│   ├── grid.ts          Board model and helpers
│   ├── heap.ts          Binary min-heap used by Dijkstra, A* and greedy
│   ├── trace.ts         Turns a search into a replayable timeline
│   └── share.ts         Encodes boards into the URL
├── store/               Zustand stores for the grid and the city map
├── hooks/               Playback loop and keyboard shortcuts
└── components/          UI (city/ holds the map view)
```

Each algorithm is a generator over a small `SearchSpace` interface (nodes,
outgoing and incoming edges, and a distance estimate). The grid and real road
networks both implement it, so the exact same code runs on both. Algorithms
yield a `frontier` or `visit` step as they work and return the final path. `runTrace` runs it to completion and records every step in a
timeline. The UI then only moves a cursor along that timeline, which makes
pausing, stepping backwards and scrubbing straightforward.

Every cell subscribes to the store for a single number describing how it should
look, so each animation frame only re-renders the cells that changed.

Road networks are stored in compressed sparse row form, and points snap to the
nearest intersection in the largest connected part of the network.

The tests check each algorithm against a deliberately naive reference solver on
hundreds of random boards and synthetic road networks, including one-way
streets. They also check that every maze generator connects all of its rooms.

## Data and attribution

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright)
contributors. Tiles by [OpenFreeMap](https://openfreemap.org) ©
[OpenMapTiles](https://openmaptiles.org). Search by
[Photon](https://photon.komoot.io). These are free community services; please
use them considerately.
