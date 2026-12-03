import {getAlgorithm} from '../lib/algorithms';
import {Mark} from '../lib/trace';
import {useBoard} from '../store/board';
import type {Status} from '../store/player';
import {cx} from '../lib/cx';
import {Stat} from './ui';

const STATUS_LABEL: Record<Status, string> = {
  idle: 'Ready',
  playing: 'Searching…',
  paused: 'Paused',
  done: 'Done',
};

export function StatsBar() {
  const algorithm = useBoard(s => getAlgorithm(s.algorithm).name);
  const status = useBoard(s => s.status);
  const trace = useBoard(s => s.trace);
  const cursor = useBoard(s => s.cursor);

  let visited = 0;
  if (trace) {
    if (cursor >= trace.searchLength) visited = trace.visitedCount;
    else
      for (let i = 0; i < cursor; i++)
        if ((trace.events[i] & 3) === Mark.Visited) visited++;
  }
  const searchDone = trace !== null && cursor >= trace.searchLength;
  const noPath = searchDone && trace.path.length === 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <span className="font-medium text-white">{algorithm}</span>
        <span
          className={cx(
            'rounded-full px-2 py-0.5 text-[11px] font-medium',
            noPath
              ? 'bg-rose-400/15 text-rose-300'
              : status === 'playing'
                ? 'animate-pulse bg-cyan-400/15 text-cyan-300'
                : status === 'done'
                  ? 'bg-emerald-400/15 text-emerald-300'
                  : 'bg-ink-800 text-ink-300',
          )}>
          {noPath ? 'No path to the end' : STATUS_LABEL[status]}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat
          label="Cells visited"
          value={trace ? visited.toLocaleString() : '—'}
          accent="text-cyan-300"
        />
        <Stat
          label="Path length"
          value={searchDone && !noPath ? `${trace.path.length - 1} steps` : '—'}
          accent="text-yellow-300"
        />
        <Stat
          label="Path cost"
          value={searchDone && !noPath ? String(trace.cost) : '—'}
          accent="text-orange-300"
        />
        <Stat
          label="Compute time"
          value={
            trace
              ? `${trace.durationMs < 0.1 ? '<0.1' : trace.durationMs.toFixed(1)} ms`
              : '—'
          }
        />
      </div>
    </div>
  );
}
