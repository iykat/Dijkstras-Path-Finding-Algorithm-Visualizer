import {MapboxOverlay} from '@deck.gl/mapbox';
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {useEffect, useMemo, useRef} from 'react';
import type {LngLat} from '../../lib/map/geo';
import {useCity, type PointKind} from '../../store/city';
import {buildScene, sceneLayers} from './layers';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

// MapLibre parses tiles in a web worker; tell it where the bundler put it.
setWorkerUrl(workerUrl);

/** Turns the style's flat building footprints into lit 3D blocks. */
function addBuildings(map: MapLibreMap) {
  const style = map.getStyle() as StyleSpecification;
  if (!style.layers.some(l => l.id === 'building')) return;
  map.removeLayer('building');
  const firstLabel = style.layers.find(l => l.type === 'symbol')?.id;
  map.addLayer(
    {
      id: 'building-3d',
      type: 'fill-extrusion',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 13,
      paint: {
        'fill-extrusion-color': [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'render_height'], 8],
          0,
          '#1b2440',
          40,
          '#2a3866',
          120,
          '#3b4f8f',
        ],
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.82,
      },
    },
    firstLabel,
  );
}

function markerElement(kind: PointKind) {
  const el = document.createElement('div');
  el.className = `city-marker city-marker-${kind}`;
  el.setAttribute(
    'aria-label',
    kind === 'start' ? 'Start (drag to move)' : 'Destination (drag to move)',
  );
  el.innerHTML =
    '<span class="city-marker-pulse"></span><span class="city-marker-dot"></span>';
  return el;
}

/** Keeps a draggable marker in sync with a point in the store. */
function useMarker(
  map: MapLibreMap | null,
  kind: PointKind,
  position: LngLat | null,
) {
  const marker = useRef<Marker | null>(null);

  useEffect(() => {
    if (!map) return;
    const m = new Marker({element: markerElement(kind), draggable: true});
    m.on('dragend', () => {
      const {lng, lat} = m.getLngLat();
      useCity.getState().setPoint(kind, [lng, lat]);
    });
    marker.current = m;
    return () => {
      m.remove();
      marker.current = null;
    };
  }, [map, kind]);

  useEffect(() => {
    const m = marker.current;
    if (!map || !m) return;
    if (position) m.setLngLat(position).addTo(map);
    else m.remove();
  }, [map, position]);
}

export function CityMap({
  map,
  onMap,
  padding,
}: {
  map: MapLibreMap | null;
  onMap: (map: MapLibreMap | null) => void;
  /** Screen space covered by floating panels, kept clear when framing. */
  padding: {left: number; bottom: number};
}) {
  const container = useRef<HTMLDivElement>(null);
  const overlay = useRef<MapboxOverlay | null>(null);

  const start = useCity(s => s.start);
  const end = useCity(s => s.end);
  const trace = useCity(s => s.trace);
  const cursor = useCity(s => s.cursor);
  const network = useCity(s => s.network);

  // Create the map once.
  useEffect(() => {
    const {start: s, end: e} = useCity.getState();
    const instance = new MapLibreMap({
      container: container.current!,
      style: STYLE_URL,
      center: s ?? e ?? [2.3376, 48.8606],
      zoom: 13.5,
      pitch: 50,
      bearing: -15,
      maxPitch: 75,
      attributionControl: {compact: true},
    });
    instance.addControl(
      new NavigationControl({visualizePitch: true}),
      'top-right',
    );
    instance.on('style.load', () => addBuildings(instance));
    // The upstream style references a few patterns its sprite lacks; fill
    // them with a transparent pixel instead of logging warnings.
    instance.setMissingStyleImageResolver(id => {
      if (!instance.hasImage(id))
        instance.addImage(id, {width: 1, height: 1, data: new Uint8Array(4)});
    });
    instance.getCanvas().style.cursor = 'crosshair';
    instance.on('click', event => {
      const {picking, setPoint} = useCity.getState();
      setPoint(picking, [event.lngLat.lng, event.lngLat.lat]);
    });

    const deck = new MapboxOverlay({interleaved: false, layers: []});
    instance.addControl(deck);
    overlay.current = deck;
    onMap(instance);

    return () => {
      onMap(null);
      overlay.current = null;
      instance.remove();
    };
  }, [onMap]);

  useMarker(map, 'start', start);
  useMarker(map, 'end', end);

  // Frame both points whenever they change.
  useEffect(() => {
    if (!map || !start || !end) return;
    const bounds = new LngLatBounds(start, start).extend(end);
    map.fitBounds(bounds, {
      padding: {
        top: 80,
        right: 80,
        bottom: 80 + padding.bottom,
        left: 80 + padding.left,
      },
      pitch: 50,
      maxZoom: 16,
      duration: 1200,
    });
    // Only re-frame for new points, not when the panel size changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, start, end]);

  const scene = useMemo(
    () => (trace && network ? buildScene(network.graph, trace) : null),
    [trace, network],
  );

  useEffect(() => {
    overlay.current?.setProps({
      layers:
        scene && trace ? sceneLayers(scene, cursor, trace.searchLength) : [],
    });
  }, [scene, cursor, trace]);

  // MapLibre's stylesheet makes the container `position: relative`, so size it
  // with height/width rather than insets.
  return <div ref={container} className="h-full w-full" />;
}
