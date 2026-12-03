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

export interface DownloadProgress {
  /** Host of the server currently being waited on or downloaded from. */
  server: string;
  /** `waiting` until a server starts sending data. */
  phase: 'waiting' | 'downloading';
  bytes: number;
}

export interface FetchOptions {
  signal?: AbortSignal;
  onProgress?: (progress: DownloadProgress) => void;
  /** Ask the next server too if one hasn't started responding by then. */
  hedgeAfterMs?: number;
  /** Give up entirely after this long. */
  timeoutMs?: number;
  endpoints?: string[];
}

const host = (url: string) => new URL(url).host;

/** Reads a response body while reporting how many bytes have arrived. */
async function readJson(
  response: Response,
  onBytes: (bytes: number) => void,
): Promise<unknown> {
  if (!response.body) return response.json();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    chunks.push(value);
    bytes += value.length;
    onBytes(bytes);
  }
  const all = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.length;
  }
  return JSON.parse(new TextDecoder().decode(all));
}

/**
 * Downloads the road network inside `box` from the public Overpass servers.
 *
 * These are busy community servers that sometimes queue a request for a long
 * time, so this "hedges": if a server hasn't started responding after
 * `hedgeAfterMs`, the next one is asked as well, and the first good answer
 * wins. Failed servers hand over to the next one immediately.
 */
export function fetchRoads(
  box: BBox,
  profile: Profile,
  {
    signal,
    onProgress,
    hedgeAfterMs = 8_000,
    timeoutMs = 90_000,
    endpoints = OVERPASS_ENDPOINTS,
  }: FetchOptions = {},
): Promise<OverpassResponse> {
  const query = buildQuery(box, profile);

  return new Promise((resolve, reject) => {
    const controllers: AbortController[] = [];
    /** Requests still in flight. */
    const active = new Set<AbortController>();
    const failures: string[] = [];
    let launched = 0;
    let settled = false;
    let receiving = false;
    let hedgeTimer: ReturnType<typeof setTimeout> | undefined;

    const finish = (done: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(hedgeTimer);
      clearTimeout(overallTimer);
      signal?.removeEventListener('abort', onAbort);
      for (const c of controllers) c.abort();
      done();
    };

    const fail = (reason: string) =>
      finish(() =>
        reject(
          new Error(
            `Couldn't load roads from OpenStreetMap: ${reason}. The public servers may be busy — try again in a moment.`,
          ),
        ),
      );

    const launch = () => {
      clearTimeout(hedgeTimer);
      if (settled || launched >= endpoints.length) return;
      const endpoint = endpoints[launched++];
      const controller = new AbortController();
      controllers.push(controller);
      active.add(controller);
      if (!receiving)
        onProgress?.({server: host(endpoint), phase: 'waiting', bytes: 0});

      fetch(endpoint, {
        method: 'POST',
        body: new URLSearchParams({data: query}),
        signal: controller.signal,
      })
        .then(async response => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          // One server is sending data: stop asking others, and let the rest
          // of this download finish however long it takes.
          receiving = true;
          clearTimeout(hedgeTimer);
          for (const c of controllers) if (c !== controller) c.abort();
          const data = (await readJson(response, bytes => {
            if (!settled)
              onProgress?.({
                server: host(endpoint),
                phase: 'downloading',
                bytes,
              });
          })) as OverpassResponse & {remark?: string};
          // Overpass reports timeouts and overload as a "remark" in an
          // otherwise successful response.
          if (data.remark && /error|timed out|out of memory/i.test(data.remark))
            throw new Error(data.remark);
          finish(() => resolve(data));
        })
        .catch((error: unknown) => {
          active.delete(controller);
          if (settled) return;
          if (!controller.signal.aborted) {
            failures.push(`${host(endpoint)}: ${String(error)}`);
            receiving = false;
          }
          // Only move on once nothing else is still in flight.
          if (active.size > 0) return;
          if (launched < endpoints.length) launch();
          else fail(failures.join('; ') || 'every server failed');
        });

      // If nothing arrives in time, ask the next server as well.
      if (launched < endpoints.length)
        hedgeTimer = setTimeout(() => !receiving && launch(), hedgeAfterMs);
    };

    const onAbort = () =>
      finish(() => reject(new DOMException('Cancelled', 'AbortError')));
    if (signal?.aborted) return onAbort();
    signal?.addEventListener('abort', onAbort);

    const overallTimer = setTimeout(
      () => fail(`no answer within ${Math.round(timeoutMs / 1000)} seconds`),
      timeoutMs,
    );
    launch();
  });
}
