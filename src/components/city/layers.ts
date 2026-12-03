import {
  DataFilterExtension,
  type DataFilterExtensionProps,
} from '@deck.gl/extensions';
import {LineLayer, PathLayer, ScatterplotLayer} from '@deck.gl/layers';
import type {LngLat} from '../../lib/map/geo';
import {nodePosition, type RoadGraph} from '../../lib/map/roadGraph';
import {Mark, type Trace} from '../../lib/trace';

/** Event index used for "never" in time filters. */
const NEVER = 1e9;

interface Segment {
  from: LngLat;
  to: LngLat;
  /** Event index at which this segment appears. */
  time: number;
}

interface FrontierPoint {
  position: LngLat;
  /** [discovered, expanded] event indices. */
  window: [number, number];
}

export interface SceneData {
  explored: Segment[];
  frontier: FrontierPoint[];
  route: Segment[];
}

/**
 * Converts a trace into geometry once. Each piece is tagged with the event
 * index at which it appears, and the GPU filters by the playback cursor every
 * frame, so playback never rebuilds any data.
 */
export function buildScene(graph: RoadGraph, trace: Trace): SceneData {
  const explored: Segment[] = [];
  const frontier: FrontierPoint[] = [];
  const route: Segment[] = [];
  const expandedAt = new Int32Array(graph.size).fill(-1);

  for (let i = 0; i < trace.searchLength; i++) {
    if ((trace.events[i] & 3) === Mark.Visited)
      expandedAt[trace.events[i] >> 2] = i;
  }
  for (let i = 0; i < trace.events.length; i++) {
    const node = trace.events[i] >> 2;
    const mark = trace.events[i] & 3;
    const parent = trace.parents[i];
    if (mark === Mark.Frontier) {
      const expanded = expandedAt[node];
      frontier.push({
        position: nodePosition(graph, node),
        window: [i, expanded < 0 ? NEVER : expanded],
      });
    } else if (parent >= 0) {
      const segment = {
        from: nodePosition(graph, parent),
        to: nodePosition(graph, node),
        time: i,
      };
      (mark === Mark.Path ? route : explored).push(segment);
    }
  }
  return {explored, frontier, route};
}

const filter1 = new DataFilterExtension({filterSize: 1});
const filter2 = new DataFilterExtension({filterSize: 2});

const COLORS = {
  explored: [34, 211, 238, 150] as const,
  wavefront: [207, 250, 254, 255] as const,
  frontier: [196, 181, 253, 235] as const,
  routeGlow: [250, 204, 21, 70] as const,
  route: [254, 240, 138, 255] as const,
};

export function sceneLayers(scene: SceneData, cursor: number, total: number) {
  // Everything with time < cursor is visible.
  const now = cursor - 1;
  // The bright wavefront trails the newest ~4% of the search.
  const trail = Math.max(25, total * 0.04);

  return [
    new LineLayer<Segment, DataFilterExtensionProps<Segment>>({
      id: 'explored',
      data: scene.explored,
      getSourcePosition: d => d.from,
      getTargetPosition: d => d.to,
      getColor: COLORS.explored,
      getWidth: 2,
      widthUnits: 'pixels',
      getFilterValue: d => d.time,
      filterRange: [-1, now],
      extensions: [filter1],
    }),
    new LineLayer<Segment, DataFilterExtensionProps<Segment>>({
      id: 'wavefront',
      data: scene.explored,
      getSourcePosition: d => d.from,
      getTargetPosition: d => d.to,
      getColor: COLORS.wavefront,
      getWidth: 3.5,
      widthUnits: 'pixels',
      getFilterValue: d => d.time,
      filterRange: [now - trail, now],
      filterSoftRange: [now - trail * 0.25, now],
      filterTransformSize: true,
      extensions: [filter1],
    }),
    new ScatterplotLayer<
      FrontierPoint,
      DataFilterExtensionProps<FrontierPoint>
    >({
      id: 'frontier',
      data: scene.frontier,
      getPosition: d => d.position,
      getFillColor: COLORS.frontier,
      getRadius: 2.6,
      radiusUnits: 'pixels',
      getFilterValue: d => d.window,
      // Discovered already, not expanded yet.
      filterRange: [
        [-1, now],
        [cursor, NEVER + 1],
      ],
      extensions: [filter2],
    }),
    new PathLayer<Segment, DataFilterExtensionProps<Segment>>({
      id: 'route-glow',
      data: scene.route,
      getPath: d => [d.from, d.to],
      getColor: COLORS.routeGlow,
      getWidth: 16,
      widthUnits: 'pixels',
      capRounded: true,
      jointRounded: true,
      getFilterValue: d => d.time,
      filterRange: [-1, now],
      extensions: [filter1],
    }),
    new PathLayer<Segment, DataFilterExtensionProps<Segment>>({
      id: 'route',
      data: scene.route,
      getPath: d => [d.from, d.to],
      getColor: COLORS.route,
      getWidth: 5,
      widthUnits: 'pixels',
      capRounded: true,
      jointRounded: true,
      getFilterValue: d => d.time,
      filterRange: [-1, now],
      extensions: [filter1],
    }),
  ];
}
