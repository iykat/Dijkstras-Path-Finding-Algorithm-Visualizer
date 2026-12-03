export type LngLat = [lng: number, lat: number];

export interface BBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

const EARTH_RADIUS = 6_371_008.8;
const RAD = Math.PI / 180;

/** Great-circle distance in metres. */
export function haversine(
  lng1: number,
  lat1: number,
  lng2: number,
  lat2: number,
): number {
  const dLat = (lat2 - lat1) * RAD;
  const dLng = (lng2 - lng1) * RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(a)));
}

export const distance = (a: LngLat, b: LngLat) =>
  haversine(a[0], a[1], b[0], b[1]);

/** Bounding box around the points, padded by `padding` metres. */
export function boundsAround(points: LngLat[], padding: number): BBox {
  const lngs = points.map(p => p[0]);
  const lats = points.map(p => p[1]);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const dLat = padding / (EARTH_RADIUS * RAD);
  const midLat = ((south + north) / 2) * RAD;
  const dLng = dLat / Math.max(Math.cos(midLat), 0.01);
  return {
    west: Math.min(...lngs) - dLng,
    south: south - dLat,
    east: Math.max(...lngs) + dLng,
    north: north + dLat,
  };
}

export const contains = (box: BBox, [lng, lat]: LngLat) =>
  lng >= box.west && lng <= box.east && lat >= box.south && lat <= box.north;

/** Bearing in degrees (0 = north, clockwise) from a to b. */
export function bearing(a: LngLat, b: LngLat): number {
  const lat1 = a[1] * RAD;
  const lat2 = b[1] * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

export function formatDistance(metres: number): string {
  return metres < 1000
    ? `${Math.round(metres)} m`
    : `${(metres / 1000).toFixed(metres < 10_000 ? 2 : 1)} km`;
}
