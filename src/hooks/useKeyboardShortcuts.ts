import {useEffect} from 'react';
import type {PlayerStore} from '../store/player';

export const SHORTCUTS: [string, string][] = [
  ['Space', 'Play / pause'],
  ['← →', 'Step (hold Shift for ×10)'],
  ['C', 'Clear path'],
  ['W  E  X', 'Wall / weight / erase tool'],
];

/**
 * Playback shortcuts for any player store. `onKey` handles extra,
 * view-specific keys and returns true when it used the key.
 */
export function useKeyboardShortcuts(
  store: PlayerStore,
  onKey?: (key: string) => boolean,
) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, select, textarea, [contenteditable]')) return;
      const player = store.getState();
      const key = event.key.toLowerCase();

      if (key === ' ') {
        // Let a focused button handle Space itself.
        if (target?.closest('button')) return;
        event.preventDefault();
        player.togglePlay();
      } else if (key === 'arrowright' || key === 'arrowleft') {
        event.preventDefault();
        const amount = event.shiftKey ? 10 : 1;
        player.step(key === 'arrowright' ? amount : -amount);
      } else if (key === 'c') {
        player.clearPath();
      } else {
        onKey?.(key);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [store, onKey]);
}
