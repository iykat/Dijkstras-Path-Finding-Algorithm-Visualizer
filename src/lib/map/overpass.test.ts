import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {fetchRoads, type DownloadProgress} from './overpass';

const BOX = {west: 2.3, south: 48.8, east: 2.4, north: 48.9};
const SERVERS = [
  'https://a.test/api',
  'https://b.test/api',
  'https://c.test/api',
];
const ROADS = {elements: [{type: 'node', id: 1, lat: 48.85, lon: 2.35}]};

type Behaviour = 'hang' | 'fail' | 'ok' | 'remark' | 'break-mid-download';

/** Fake fetch: each server behaves as configured and honours abort signals. */
function fakeFetch(behaviours: Record<string, Behaviour>) {
  const calls: string[] = [];
  const aborted: string[] = [];
  const fetch = vi.fn((url: string, init: RequestInit) => {
    calls.push(new URL(url).host);
    const signal = init.signal!;
    return new Promise<Response>((resolve, reject) => {
      signal.addEventListener('abort', () => {
        aborted.push(new URL(url).host);
        reject(new DOMException('Aborted', 'AbortError'));
      });
      const behaviour = behaviours[url];
      if (behaviour === 'fail') resolve(new Response('busy', {status: 429}));
      if (behaviour === 'ok') resolve(new Response(JSON.stringify(ROADS)));
      if (behaviour === 'remark')
        resolve(
          new Response(
            JSON.stringify({
              elements: [],
              remark: 'runtime error: Query timed out',
            }),
          ),
        );
      if (behaviour === 'break-mid-download') {
        const body = new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"elements":['));
            controller.error(new TypeError('network error'));
          },
        });
        resolve(new Response(body));
      }
    });
  });
  vi.stubGlobal('fetch', fetch);
  return {calls, aborted};
}

const servers = (...b: Behaviour[]) =>
  Object.fromEntries(SERVERS.map((url, i) => [url, b[i]]));

describe('fetchRoads', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const run = (
    signal?: AbortSignal,
    onProgress?: (p: DownloadProgress) => void,
  ) =>
    fetchRoads(BOX, 'drive', {
      endpoints: SERVERS,
      hedgeAfterMs: 1000,
      timeoutMs: 10_000,
      signal,
      onProgress,
    });

  it('uses the first server when it answers', async () => {
    const {calls} = fakeFetch(servers('ok', 'ok', 'ok'));
    await expect(run()).resolves.toEqual(ROADS);
    expect(calls).toEqual(['a.test']);
  });

  it('asks a backup when the first server is slow, and cancels the slow one', async () => {
    const {calls, aborted} = fakeFetch(servers('hang', 'ok', 'ok'));
    const result = run();
    await vi.advanceTimersByTimeAsync(999);
    expect(calls).toEqual(['a.test']);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toEqual(ROADS);
    expect(calls).toEqual(['a.test', 'b.test']);
    expect(aborted).toContain('a.test');
  });

  it('moves on immediately when a server fails', async () => {
    const {calls} = fakeFetch(servers('fail', 'remark', 'ok'));
    await expect(run()).resolves.toEqual(ROADS);
    expect(calls).toEqual(['a.test', 'b.test', 'c.test']);
  });

  it('recovers when a download breaks halfway', async () => {
    const {calls} = fakeFetch(servers('break-mid-download', 'ok', 'ok'));
    await expect(run()).resolves.toEqual(ROADS);
    expect(calls).toEqual(['a.test', 'b.test']);
  });

  it('explains what went wrong when every server fails', async () => {
    fakeFetch(servers('fail', 'fail', 'remark'));
    await expect(run()).rejects.toThrow(
      /a\.test: Error: HTTP 429.*c\.test.*timed out/,
    );
  });

  it('gives up after the overall timeout', async () => {
    fakeFetch(servers('hang', 'hang', 'hang'));
    const result = run();
    const assertion = expect(result).rejects.toThrow(
      /no answer within 10 seconds/,
    );
    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;
  });

  it('can be cancelled', async () => {
    const {aborted} = fakeFetch(servers('hang', 'hang', 'hang'));
    const controller = new AbortController();
    const result = run(controller.signal);
    const assertion = expect(result).rejects.toThrow(/Cancelled/);
    await vi.advanceTimersByTimeAsync(1500);
    controller.abort();
    await assertion;
    expect(aborted.sort()).toEqual(['a.test', 'b.test']);
  });

  it('reports which server it is waiting on, then the bytes received', async () => {
    fakeFetch(servers('hang', 'ok', 'ok'));
    const updates: DownloadProgress[] = [];
    const result = run(undefined, p => updates.push(p));
    await vi.advanceTimersByTimeAsync(1000);
    await result;
    expect(updates[0]).toEqual({server: 'a.test', phase: 'waiting', bytes: 0});
    expect(updates[1]).toEqual({server: 'b.test', phase: 'waiting', bytes: 0});
    expect(updates.at(-1)).toMatchObject({
      server: 'b.test',
      phase: 'downloading',
    });
    expect(updates.at(-1)!.bytes).toBe(JSON.stringify(ROADS).length);
  });
});
