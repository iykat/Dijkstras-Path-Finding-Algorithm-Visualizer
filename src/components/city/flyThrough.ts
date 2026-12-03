import type {Map as MapLibreMap} from 'maplibre-gl';
import {bearing, distance, type LngLat} from '../../lib/map/geo';

/** Point at `d` metres along a polyline with cumulative lengths `acc`. */
function pointAt(points: LngLat[], acc: number[], d: number): LngLat {
  const total = acc[acc.length - 1];
  const target = Math.max(0, Math.min(d, total));
  let i = 1;
  while (i < acc.length - 1 && acc[i] < target) i++;
  const span = acc[i] - acc[i - 1] || 1;
  const t = (target - acc[i - 1]) / span;
  const [a, b] = [points[i - 1], points[i]];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Shortest signed difference between two angles in degrees. */
const angleDelta = (from: number, to: number) =>
  ((to - from + 540) % 360) - 180;

/**
 * Flies the camera along a route like a chase cam. Returns a function that
 * stops the flight. `onEnd` runs when it finishes or is stopped.
 */
export function flyAlong(
  map: MapLibreMap,
  points: LngLat[],
  onEnd: () => void,
): () => void {
  const acc = [0];
  for (let i = 1; i < points.length; i++)
    acc.push(acc[i - 1] + distance(points[i - 1], points[i]));
  const total = acc[acc.length - 1];
  // Roughly 250 m per second, between 6 and 25 seconds.
  const duration = Math.min(25_000, Math.max(6_000, (total / 250) * 1000));
  const lookAhead = Math.min(120, total / 4);

  let frame = 0;
  let stopped = false;
  let heading = bearing(points[0], pointAt(points, acc, lookAhead));
  const startedAt = performance.now();

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    map.off('mousedown', stop);
    map.off('touchstart', stop);
    map.off('wheel', stop);
    onEnd();
  };

  const tick = (now: number) => {
    const progress = Math.min(1, (now - startedAt) / duration);
    // Ease in and out.
    const eased =
      progress < 0.5 ? 2 * progress ** 2 : 1 - (-2 * progress + 2) ** 2 / 2;
    const d = eased * total;
    const here = pointAt(points, acc, d);
    const ahead = pointAt(points, acc, d + lookAhead);
    if (distance(here, ahead) > 1)
      heading += angleDelta(heading, bearing(here, ahead)) * 0.08;
    map.jumpTo({center: here, bearing: heading, pitch: 65, zoom: 16.8});
    if (progress < 1) frame = requestAnimationFrame(tick);
    else stop();
  };

  map.on('mousedown', stop);
  map.on('touchstart', stop);
  map.on('wheel', stop);
  frame = requestAnimationFrame(tick);
  return stop;
}
