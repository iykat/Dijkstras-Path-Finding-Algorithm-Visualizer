import type {BBox} from './geo';

export type Profile = 'drive' | 'walk';

/** Raw Overpass API response (`out body; >; out skel qt;`). */
export interface OverpassResponse {
  elements: OverpassElement[];
}

export type OverpassElement =
  | {type: 'node'; id: number; lat: number; lon: number}
  | {type: 'way'; id: number; nodes: number[]; tags?: Record<string, string>};

/** Public Overpass instances, tried in order. */
export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const DRIVE_HIGHWAYS =
  'motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link';
const WALK_HIGHWAYS =
  'primary|secondary|tertiary|unclassified|residential|living_street|service|road|pedestrian|footway|path|steps|track|cycleway|primary_link|secondary_link|tertiary_link';

export function buildQuery(box: BBox, profile: Profile): string {
  const bbox = [box.south, box.west, box.north, box.east]
    .map(n => n.toFixed(6))
    .join(',');
  const filter =
    profile === 'drive'
      ? `way["highway"~"^(${DRIVE_HIGHWAYS})$"]["access"!~"^(private|no)$"]["service"!~"^(parking_aisle|driveway|drive-through|private)$"]["area"!="yes"]`
      : `way["highway"~"^(${WALK_HIGHWAYS})$"]["foot"!="no"]["access"!~"^(private|no)$"]["area"!="yes"]`;
  return `[out:json][timeout:60];${filter}(${bbox});out body;>;out skel qt;`;
}

/** Downloads the road network inside `box`, falling back across mirrors. */
export async function fetchRoads(
  box: BBox,
  profile: Profile,
  signal?: AbortSignal,
): Promise<OverpassResponse> {
  const body = new URLSearchParams({data: buildQuery(box, profile)});
  let lastError: unknown = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {method: 'POST', body, signal});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as OverpassResponse;
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
    }
  }
  throw new Error(
    `Couldn't load roads from OpenStreetMap (${String(lastError)}). The servers may be busy — try again in a moment.`,
  );
}
