import {
  Eraser,
  Pause,
  Play,
  Rabbit,
  RotateCcw,
  StepBack,
  StepForward,
  Turtle,
} from 'lucide-react';
import type {ReactNode} from 'react';
import {MAX_SPEED, MIN_SPEED, type PlayerStore} from '../store/player';
import {Button} from './ui';

export function PlaybackBar({
  store,
  busy = false,
  children,
}: {
  store: PlayerStore;
  /** Shows a loading state on the play button. */
  busy?: boolean;
  /** Extra controls shown at the end of the bar. */
  children?: ReactNode;
}) {
  const status = store(s => s.status);
  const cursor = store(s => s.cursor);
  const total = store(s => s.trace?.events.length ?? 0);
  const speed = store(s => s.speed);
  const {togglePlay, step, seek, setSpeed, clearPath} = store.getState();

  const playing = status === 'playing';
  const replay = status === 'done';
  const label = busy
    ? 'Loading…'
    : playing
      ? 'Pause'
      : status === 'paused'
        ? 'Resume'
        : replay
          ? 'Replay'
          : 'Visualize';
  const PlayIcon = playing ? Pause : replay ? RotateCcw : Play;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-ink-900/80 p-3 ring-1 ring-ink-700 backdrop-blur">
      <div className="flex items-center gap-1.5">
        <Button
          variant="primary"
          className="w-32"
          onClick={togglePlay}
          title="Play / pause (Space)">
          <PlayIcon
            className="size-4"
            fill={playing || replay ? 'none' : 'currentColor'}
          />
          {label}
        </Button>
        <Button
          variant="ghost"
          className="px-2"
          onClick={() => step(-1)}
          disabled={busy || cursor === 0}
          aria-label="Step back"
          title="Step back (←)">
          <StepBack className="size-4" />
        </Button>
        <Button
          variant="ghost"
          className="px-2"
          onClick={() => step(1)}
          disabled={busy || (total > 0 && cursor === total)}
          aria-label="Step forward"
          title="Step forward (→)">
          <StepForward className="size-4" />
        </Button>
      </div>

      <label className="flex min-w-40 flex-1 items-center gap-3 text-xs text-ink-400">
        <span className="sr-only">Timeline</span>
        <input
          type="range"
          className="w-full"
          min={0}
          max={Math.max(total, 1)}
          value={cursor}
          disabled={total === 0}
          onChange={event => seek(Number(event.target.value))}
        />
        <span className="w-20 text-right font-mono tabular-nums">
          {cursor}/{total}
        </span>
      </label>

      <label
        className="flex items-center gap-2 text-ink-400"
        title="Animation speed">
        <span className="sr-only">Speed</span>
        <Turtle className="size-4" />
        <input
          type="range"
          className="w-24"
          min={MIN_SPEED}
          max={MAX_SPEED}
          value={speed}
          onChange={event => setSpeed(Number(event.target.value))}
        />
        <Rabbit className="size-4" />
      </label>

      <Button
        variant="ghost"
        onClick={clearPath}
        disabled={total === 0}
        title="Clear path (C)">
        <Eraser className="size-4" />
        Clear path
      </Button>
      {children}
    </div>
  );
}
