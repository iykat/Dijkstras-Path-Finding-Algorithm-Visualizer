import {ALGORITHMS} from '../algorithms';
import type {AlgorithmId} from '../types';
import type {LngLat} from './geo';
import type {Profile} from './overpass';

/*
 * Map routes are shared as
 *   #map&s=<lat>,<lng>&e=<lat>,<lng>&p=<drive|walk>&a=<algorithm>
 */

export interface CityLink {
  start: LngLat | null;
  end: LngLat | null;
  profile: Profile | null;
  algorithm: AlgorithmId | null;
}

export const isCityHash = (hash: string) => /^#map(&|$)/.test(hash);

const formatPoint = ([lng, lat]: LngLat) =>
  `${lat.toFixed(6)},${lng.toFixed(6)}`;

function parsePoint(text: string | null): LngLat | null {
  if (!text) return null;
  const [lat, lng] = text.split(',').map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 85 || Math.abs(lng) > 180) return null;
  return [lng, lat];
}

export function buildCityHash(link: CityLink): string {
  const parts = ['#map'];
  if (link.start) parts.push(`s=${formatPoint(link.start)}`);
  if (link.end) parts.push(`e=${formatPoint(link.end)}`);
  if (link.profile) parts.push(`p=${link.profile}`);
  if (link.algorithm) parts.push(`a=${link.algorithm}`);
  return parts.join('&');
}

export function parseCityHash(hash: string): CityLink | null {
  if (!isCityHash(hash)) return null;
  const params = new URLSearchParams(hash.slice('#map'.length));
  const p = params.get('p');
  const a = params.get('a');
  return {
    start: parsePoint(params.get('s')),
    end: parsePoint(params.get('e')),
    profile: p === 'drive' || p === 'walk' ? p : null,
    algorithm: ALGORITHMS.some(x => x.id === a) ? (a as AlgorithmId) : null,
  };
}
