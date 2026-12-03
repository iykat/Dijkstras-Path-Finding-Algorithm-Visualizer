import {create} from 'zustand';
import {
  boundsAround,
  contains,
  distance,
  type BBox,
  type LngLat,
} from '../lib/map/geo';
import {
  fetchRoads,
  type DownloadProgress,
  type Profile,
} from '../lib/map/overpass';
import {
  buildRoadGraph,
  nearestNode,
  nodePosition,
  roadSpace,
  type RoadGraph,
} from '../lib/map/roadGraph';
import {parseCityHash} from '../lib/map/share';
import {runTrace} from '../lib/trace';
import type {AlgorithmId} from '../lib/types';
import type {PlaybackRate, PlayerState, Status} from './player';

export type PointKind = 'start' | 'end';

/** Longest straight-line trip we will download roads for, in metres. */
export const MAX_TRIP: Record<Profile, number> = {drive: 12_000, walk: 5_000};

/** Average speeds used for the travel time estimate, in km/h. */
export const AVERAGE_SPEED: Record<Profile, number> = {drive: 30, walk: 5};

/** A worked example so there is something to run straight away. */
export const EXAMPLE = {
  name: 'Louvre → Eiffel Tower',
  start: [2.3376, 48.8606] as LngLat,
  end: [2.2945, 48.8584] as LngLat,
};

interface Network {
  graph: RoadGraph;
  box: BBox;
  profile: Profile;
}

interface CityState extends PlayerState {
  start: LngLat | null;
  end: LngLat | null;
  /** Which point the next map click sets. */
  picking: PointKind;
  profile: Profile;
  algorithm: AlgorithmId;
  network: Network | null;
  startNode: number;
  endNode: number;
  loading: boolean;
  /** Live download status while `loading`; `startedAt` is a performance.now() time. */
  progress: (DownloadProgress & {startedAt: number}) | null;
  error: string | null;

  setPoint: (kind: PointKind, position: LngLat) => void;
  setPicking: (kind: PointKind) => void;
  swapPoints: () => void;
  setProfile: (profile: Profile) => void;
  setAlgorithm: (algorithm: AlgorithmId) => void;
  play: () => void;
  pause: () => void;
  reset: () => void;
  cancelLoad: () => void;
}

/**
 * The search takes about 60 s at the slowest speed and 1.5 s at the fastest,
 * whatever the size of the network; the route then draws in about 1.6 s.
 */
export const cityRate: PlaybackRate = (trace, speed) => {
  const seconds = 60 * (1.5 / 60) ** ((speed - 1) / 9);
  const pathEvents = trace.events.length - trace.searchLength;
  return {
    search: Math.max(30, trace.searchLength / seconds),
    path: Math.max(20, pathEvents / 1.6),
  };
};

const idleRun = {
  status: 'idle' as Status,
  trace: null,
  cursor: 0,
};

function initialState() {
  const link =
    typeof window === 'undefined' ? null : parseCityHash(window.location.hash);
  const shared = link?.start || link?.end;
  return {
    start: shared ? link.start : EXAMPLE.start,
    end: shared ? link.end : EXAMPLE.end,
    picking: (shared && !link.start ? 'start' : 'end') as PointKind,
    profile: link?.profile ?? ('drive' as Profile),
    algorithm: link?.algorithm ?? ('astar' as AlgorithmId),
    speed: 6,
    network: null,
    startNode: -1,
    endNode: -1,
    loading: false,
    progress: null,
    error: null,
    ...idleRun,
  };
}

const covers = (network: Network | null, profile: Profile, points: LngLat[]) =>
  network !== null &&
  network.profile === profile &&
  points.every(p => contains(network.box, p));

export const useCity = create<CityState>()((set, get) => {
  let loadId = 0;
  let abort: AbortController | null = null;

  /** Runs the search on an already loaded network. */
  const runOn = (network: Network, animate: boolean) => {
    const {start, end, algorithm} = get();
    const {graph} = network;
    const startNode = nearestNode(graph, start!);
    const endNode = nearestNode(graph, end!);
    if (startNode < 0) {
      set({loading: false, error: 'No roads found around these points.'});
      return;
    }
    if (startNode === endNode) {
      set({
        loading: false,
        error: 'Start and destination snap to the same spot. Move them apart.',
      });
      return;
    }
    const trace = runTrace(roadSpace(graph, startNode, endNode), algorithm);
    set({
      network,
      startNode,
      endNode,
      // Snap the markers onto the road network.
      start: nodePosition(graph, startNode),
      end: nodePosition(graph, endNode),
      loading: false,
      error: null,
      trace,
      cursor: animate ? 0 : trace.events.length,
      status: animate ? 'playing' : 'done',
    });
  };

  const loadAndRun = async () => {
    const {start, end, profile, network} = get();
    if (!start || !end) {
      set({error: 'Pick a start and a destination on the map first.'});
      return;
    }
    const trip = distance(start, end);
    if (trip > MAX_TRIP[profile]) {
      set({
        error: `That's ${(trip / 1000).toFixed(1)} km apart. Pick points within ${MAX_TRIP[profile] / 1000} km of each other when ${profile === 'drive' ? 'driving' : 'walking'}.`,
      });
      return;
    }
    if (covers(network, profile, [start, end])) {
      runOn(network!, true);
      return;
    }

    const id = ++loadId;
    abort?.abort();
    abort = new AbortController();
    const startedAt = performance.now();
    set({loading: true, error: null, progress: null, ...idleRun});
    const box = boundsAround([start, end], Math.max(500, trip * 0.25));
    try {
      const data = await fetchRoads(box, profile, {
        signal: abort.signal,
        onProgress: progress => {
          if (id === loadId) set({progress: {...progress, startedAt}});
        },
      });
      if (id !== loadId) return;
      set({progress: null});
      const graph = buildRoadGraph(data, profile);
      if (graph.size === 0) {
        set({loading: false, error: 'No roads found in this area.'});
        return;
      }
      runOn({graph, box, profile}, true);
    } catch (error) {
      if (id !== loadId) return;
      set({
        loading: false,
        progress: null,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  };

  /** Cancels any download and drops the current run. */
  const invalidate = () => {
    loadId++;
    abort?.abort();
    return {...idleRun, loading: false, progress: null, error: null};
  };

  const moveTo = (cursor: number, keepPlaying: boolean) => {
    const {trace} = get();
    if (!trace) return;
    const clamped = Math.max(0, Math.min(cursor, trace.events.length));
    const finished = clamped === trace.events.length;
    set({
      cursor: clamped,
      status: finished ? 'done' : keepPlaying ? 'playing' : 'paused',
    });
  };

  return {
    ...initialState(),

    play: () => {
      const {status, trace, cursor, loading} = get();
      if (loading) return;
      if (trace) {
        set({
          status: 'playing',
          cursor:
            status === 'done' && cursor === trace.events.length ? 0 : cursor,
        });
        return;
      }
      void loadAndRun();
    },
    pause: () => {
      if (get().status === 'playing') set({status: 'paused'});
    },
    togglePlay: () =>
      get().status === 'playing' ? get().pause() : get().play(),
    step: delta => moveTo(get().cursor + delta, false),
    seek: cursor => moveTo(cursor, false),
    advanceTo: cursor => moveTo(cursor, true),
    setSpeed: speed => set({speed}),
    clearPath: () => set(invalidate()),

    setPoint: (kind, position) => {
      const state = get();
      const wasDone = state.status === 'done';
      set({
        [kind]: position,
        picking: kind === 'start' ? 'end' : state.picking,
        ...invalidate(),
      });
      // Results follow the markers live, as long as the roads are loaded.
      const {start, end, profile, network} = get();
      if (wasDone && start && end && covers(network, profile, [start, end]))
        runOn(network!, false);
    },
    setPicking: picking => set({picking}),
    swapPoints: () => {
      const {start, end, status, network, profile} = get();
      set({start: end, end: start, ...invalidate()});
      if (
        status === 'done' &&
        start &&
        end &&
        covers(network, profile, [start, end])
      )
        runOn(network!, false);
    },
    setProfile: profile => set({profile, ...invalidate()}),
    setAlgorithm: algorithm => {
      const {status, network} = get();
      set({algorithm});
      if (status === 'done' && network) runOn(network, false);
      else set(invalidate());
    },
    reset: () =>
      set({start: null, end: null, picking: 'start', ...invalidate()}),
    cancelLoad: () => set(invalidate()),
  };
});
