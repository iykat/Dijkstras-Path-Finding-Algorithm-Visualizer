import {Plane, Square} from 'lucide-react';
import type {Map as MapLibreMap} from 'maplibre-gl';
import {useEffect, useRef, useState} from 'react';
import {useKeyboardShortcuts} from '../../hooks/useKeyboardShortcuts';
import {usePlayback} from '../../hooks/usePlayback';
import {nodePosition} from '../../lib/map/roadGraph';
import {cityRate, useCity} from '../../store/city';
import {PlaybackBar} from '../PlaybackBar';
import {Button} from '../ui';
import {CityMap} from './CityMap';
import {CityPanel} from './CityPanel';
import {flyAlong} from './flyThrough';
import {LoadingStatus} from './LoadingStatus';

function useIsDesktop() {
  const query = '(min-width: 1024px)';
  const [matches, setMatches] = useState(
    () => window.matchMedia(query).matches,
  );
  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = () => setMatches(list.matches);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, []);
  return matches;
}

function FlyButton({map}: {map: MapLibreMap | null}) {
  const status = useCity(s => s.status);
  const trace = useCity(s => s.trace);
  const network = useCity(s => s.network);
  const [flying, setFlying] = useState(false);
  const stop = useRef<(() => void) | null>(null);

  // Stop flying if the route goes away.
  useEffect(() => {
    if (!trace) stop.current?.();
  }, [trace]);
  useEffect(() => () => stop.current?.(), []);

  const canFly =
    map && network && trace && status === 'done' && trace.path.length > 1;

  const toggle = () => {
    if (flying) {
      stop.current?.();
      return;
    }
    if (!canFly) return;
    const points = trace.path.map(n => nodePosition(network.graph, n));
    setFlying(true);
    stop.current = flyAlong(map, points, () => {
      setFlying(false);
      stop.current = null;
    });
  };

  return (
    <Button
      variant={flying ? 'secondary' : 'ghost'}
      onClick={toggle}
      disabled={!canFly && !flying}
      title="Fly the camera along the route">
      {flying ? <Square className="size-4" /> : <Plane className="size-4" />}
      {flying ? 'Stop' : 'Fly the route'}
    </Button>
  );
}

export default function CityView() {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const loading = useCity(s => s.loading);
  const desktop = useIsDesktop();
  usePlayback(useCity, cityRate);
  useKeyboardShortcuts(useCity);

  // Keep floating panels from covering what the camera frames.
  const padding = desktop ? {left: 380, bottom: 90} : {left: 0, bottom: 0};

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:relative">
      <div className="relative h-[62dvh] shrink-0 lg:absolute lg:inset-0 lg:h-auto">
        <CityMap map={map} onMap={setMap} padding={padding} />
        <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3 lg:left-[24.5rem]">
          <LoadingStatus />
        </div>
      </div>
      <div className="z-10 p-3 lg:absolute lg:right-4 lg:bottom-4 lg:left-[24.5rem] lg:p-0">
        <PlaybackBar store={useCity} busy={loading}>
          <FlyButton map={map} />
        </PlaybackBar>
      </div>
      <aside className="z-10 border-t border-ink-800 bg-ink-950/90 p-4 lg:absolute lg:top-4 lg:bottom-4 lg:left-4 lg:w-[23rem] lg:overflow-y-auto lg:rounded-2xl lg:border lg:border-ink-700 lg:shadow-2xl lg:backdrop-blur-md">
        <CityPanel map={map} />
      </aside>
    </div>
  );
}
