import {
  ArrowUpDown,
  Car,
  Footprints,
  LocateFixed,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react';
import type {Map as MapLibreMap} from 'maplibre-gl';
import {useState} from 'react';
import {cx} from '../../lib/cx';
import {distance, formatDistance, type LngLat} from '../../lib/map/geo';
import type {Profile} from '../../lib/map/overpass';
import {Mark} from '../../lib/trace';
import {
  AVERAGE_SPEED,
  MAX_TRIP,
  useCity,
  type PointKind,
} from '../../store/city';
import {AlgorithmPicker} from '../AlgorithmPicker';
import {Button, Panel, Segmented, Stat} from '../ui';
import {PlaceSearch} from './PlaceSearch';

const formatPoint = ([lng, lat]: LngLat) =>
  `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

function PointRow({kind}: {kind: PointKind}) {
  const position = useCity(s => s[kind]);
  const picking = useCity(s => s.picking);
  const setPicking = useCity(s => s.setPicking);
  const active = picking === kind;
  return (
    <button
      type="button"
      onClick={() => setPicking(kind)}
      aria-pressed={active}
      className={cx(
        'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left ring-1 transition-colors',
        active
          ? 'bg-ink-800 ring-cyan-400/60'
          : 'bg-ink-900/70 ring-ink-700 hover:ring-ink-600',
      )}>
      <span
        className={cx(
          'size-3 shrink-0 rounded-full ring-2 ring-white',
          kind === 'start' ? 'bg-start' : 'bg-end',
        )}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-ink-400">
          {kind === 'start' ? 'Start' : 'Destination'}
        </span>
        <span className="block truncate font-mono text-sm text-white">
          {position ? formatPoint(position) : 'Not set'}
        </span>
      </span>
      {active && (
        <span className="text-[11px] whitespace-nowrap text-cyan-300">
          Click map
        </span>
      )}
    </button>
  );
}

const PROFILES = [
  {value: 'drive' as Profile, label: 'Drive', icon: <Car className="size-4" />},
  {
    value: 'walk' as Profile,
    label: 'Walk',
    icon: <Footprints className="size-4" />,
  },
];

function RouteStats() {
  const trace = useCity(s => s.trace);
  const cursor = useCity(s => s.cursor);
  const network = useCity(s => s.network);
  const profile = useCity(s => s.profile);
  if (!trace || !network) return null;

  let explored = 0;
  if (cursor >= trace.searchLength) explored = trace.visitedCount;
  else
    for (let i = 0; i < cursor; i++)
      if ((trace.events[i] & 3) === Mark.Visited) explored++;
  const searchDone = cursor >= trace.searchLength;
  const found = trace.path.length > 0;
  const minutes = (trace.cost / 1000 / AVERAGE_SPEED[profile]) * 60;
  const share = (explored / network.graph.size) * 100;

  return (
    <Panel title="Results">
      {searchDone && !found && (
        <p className="rounded-lg bg-rose-400/10 px-3 py-2 text-sm text-rose-300">
          No route found. One-way streets or the edge of the loaded area may
          block the way. Try walking, or move the points.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="Intersections explored"
          value={explored.toLocaleString()}
          accent="text-cyan-300"
        />
        <Stat
          label="Share of network"
          value={`${share.toFixed(1)}%`}
          accent="text-violet-300"
        />
        <Stat
          label="Route length"
          value={searchDone && found ? formatDistance(trace.cost) : '—'}
          accent="text-yellow-300"
        />
        <Stat
          label={profile === 'drive' ? 'Est. drive time' : 'Est. walk time'}
          value={
            searchDone && found
              ? `${Math.max(1, Math.round(minutes))} min`
              : '—'
          }
          accent="text-orange-300"
        />
      </div>
      <p className="text-xs text-ink-400">
        Searched {network.graph.size.toLocaleString()} intersections and{' '}
        {network.graph.edgeCount.toLocaleString()} road segments in{' '}
        {trace.durationMs.toFixed(0)} ms.
      </p>
    </Panel>
  );
}

export function CityPanel({map}: {map: MapLibreMap | null}) {
  const profile = useCity(s => s.profile);
  const setProfile = useCity(s => s.setProfile);
  const algorithm = useCity(s => s.algorithm);
  const setAlgorithm = useCity(s => s.setAlgorithm);
  const swapPoints = useCity(s => s.swapPoints);
  const reset = useCity(s => s.reset);
  const error = useCity(s => s.error);
  const loading = useCity(s => s.loading);
  const [locating, setLocating] = useState(false);

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({coords}) => {
        setLocating(false);
        const position: LngLat = [coords.longitude, coords.latitude];
        const {end, profile, setPoint} = useCity.getState();
        setPoint('start', position);
        // Drop the destination if it is too far away to route to.
        if (end && distance(position, end) > MAX_TRIP[profile])
          useCity.setState({end: null, picking: 'end'});
        map?.flyTo({center: position, zoom: 15});
      },
      () => setLocating(false),
      {enableHighAccuracy: true, timeout: 10_000},
    );
  };

  return (
    <div className="space-y-5">
      <Panel title="Route">
        <PlaceSearch map={map} />
        <div className="relative space-y-1.5">
          <PointRow kind="start" />
          <PointRow kind="end" />
          <button
            type="button"
            onClick={swapPoints}
            title="Swap start and destination"
            aria-label="Swap start and destination"
            className="absolute top-1/2 right-[-0.6rem] -translate-y-1/2 rounded-full bg-ink-700 p-1.5 text-ink-300 ring-1 ring-ink-600 hover:text-white">
            <ArrowUpDown className="size-3.5" />
          </button>
        </div>
        <div className="flex gap-1.5">
          <Button
            className="flex-1 text-[13px]"
            onClick={locate}
            disabled={locating}>
            <LocateFixed
              className={cx('size-4', locating && 'animate-pulse')}
            />
            Use my location
          </Button>
          <Button
            className="text-[13px]"
            onClick={reset}
            title="Clear both points">
            <RotateCcw className="size-4" />
            Reset
          </Button>
        </div>
        <Segmented
          label="Travel mode"
          options={PROFILES}
          value={profile}
          onChange={setProfile}
        />
        {loading && (
          <p className="animate-pulse text-xs text-cyan-300">
            Downloading the road network from OpenStreetMap…
          </p>
        )}
        {error && (
          <p className="flex gap-1.5 rounded-lg bg-rose-400/10 px-3 py-2 text-xs text-rose-300">
            <TriangleAlert className="mt-px size-3.5 shrink-0" />
            {error}
          </p>
        )}
      </Panel>
      <RouteStats />
      <AlgorithmPicker
        value={algorithm}
        onChange={setAlgorithm}
        costLabel="shortest route"
      />
    </div>
  );
}
