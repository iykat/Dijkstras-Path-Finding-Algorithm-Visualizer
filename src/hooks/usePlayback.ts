import {useEffect} from 'react';
import type {PlaybackRate, PlayerStore} from '../store/player';

/**
 * Drives playback: while the store is playing, advances its trace cursor on
 * every animation frame according to `rate`.
 */
export function usePlayback(store: PlayerStore, rate: PlaybackRate) {
  const status = store(s => s.status);
  const speed = store(s => s.speed);
  const trace = store(s => s.trace);

  useEffect(() => {
    if (status !== 'playing' || !trace) return;
    const rates = rate(trace, speed);
    // Measure everything in search steps; a path step costs proportionally more.
    const pathStepCost = rates.search / rates.path;
    let budget = 1; // Show the first step immediately.
    let last = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      budget += ((now - last) / 1000) * rates.search;
      last = now;
      const {cursor, advanceTo} = store.getState();
      let next = cursor;
      while (next < trace.events.length) {
        const cost = next >= trace.searchLength ? pathStepCost : 1;
        if (budget < cost) break;
        budget -= cost;
        next++;
      }
      if (next !== cursor) advanceTo(next);
      if (next < trace.events.length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [status, speed, trace, store, rate]);
}
