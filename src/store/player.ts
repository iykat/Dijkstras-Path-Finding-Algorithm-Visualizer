import type {Trace} from '../lib/trace';

export type Status = 'idle' | 'playing' | 'paused' | 'done';

export const MIN_SPEED = 1;
export const MAX_SPEED = 10;

/** What the playback bar and playback loop need from a store. */
export interface PlayerState {
  status: Status;
  trace: Trace | null;
  /** Number of trace events currently shown. */
  cursor: number;
  speed: number;
  togglePlay: () => void;
  /** Moves the cursor by `delta`, pausing playback. */
  step: (delta: number) => void;
  /** Moves the cursor to an absolute position, pausing playback. */
  seek: (cursor: number) => void;
  /** Used by the playback loop to move forward without pausing. */
  advanceTo: (cursor: number) => void;
  setSpeed: (speed: number) => void;
  clearPath: () => void;
}

/** Any zustand store whose state includes the player fields. */
export interface PlayerStore {
  <U>(selector: (state: PlayerState) => U): U;
  getState: () => PlayerState;
}

/** Steps per second for the search phase and the path phase of a trace. */
export type PlaybackRate = (
  trace: Trace,
  speed: number,
) => {search: number; path: number};
