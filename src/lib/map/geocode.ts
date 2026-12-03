import type {LngLat} from './geo';

export interface Place {
  name: string;
  detail: string;
  position: LngLat;
}

interface PhotonFeature {
  geometry: {coordinates: LngLat};
  properties: Record<string, string | undefined>;
}

/** Place search via Photon (OpenStreetMap data, no API key). */
export async function searchPlaces(
  query: string,
  near: LngLat | null,
  signal?: AbortSignal,
): Promise<Place[]> {
  const params = new URLSearchParams({q: query, limit: '6', lang: 'en'});
  if (near) {
    params.set('lon', near[0].toFixed(4));
    params.set('lat', near[1].toFixed(4));
  }
  const response = await fetch(`https://photon.komoot.io/api/?${params}`, {
    signal,
  });
  if (!response.ok) throw new Error(`Search failed (HTTP ${response.status})`);
  const data = (await response.json()) as {features: PhotonFeature[]};
  return data.features.map(({geometry, properties: p}) => {
    const name = p.name ?? [p.housenumber, p.street].filter(Boolean).join(' ');
    const detail = [p.street && p.name ? p.street : null, p.city, p.country]
      .filter((x): x is string => Boolean(x) && x !== name)
      .join(', ');
    return {name: name || detail, detail, position: geometry.coordinates};
  });
}
