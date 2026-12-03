import {Loader2, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useCity} from '../../store/city';

const formatBytes = (bytes: number) =>
  bytes < 1_000_000
    ? `${Math.max(1, Math.round(bytes / 1000))} kB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`;

/** Live status of the road network download, floating over the map. */
export function LoadingStatus() {
  const loading = useCity(s => s.loading);
  const progress = useCity(s => s.progress);
  const cancel = useCity(s => s.cancelLoad);
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    if (!loading) return;
    const timer = setInterval(() => setNow(performance.now()), 500);
    return () => clearInterval(timer);
  }, [loading]);

  if (!loading) return null;
  const seconds = progress
    ? Math.max(0, Math.floor((now - progress.startedAt) / 1000))
    : 0;
  const message = !progress
    ? 'Preparing request…'
    : progress.phase === 'waiting'
      ? `Waiting for ${progress.server}`
      : `Downloading roads · ${formatBytes(progress.bytes)}`;

  return (
    <div
      role="status"
      className="pointer-events-auto flex items-center gap-3 rounded-full bg-ink-900/90 py-1.5 pr-1.5 pl-4 text-sm text-slate-200 shadow-2xl ring-1 ring-cyan-400/40 backdrop-blur">
      <Loader2 className="size-4 shrink-0 animate-spin text-cyan-300" />
      <span className="min-w-0">
        <span className="block truncate">{message}</span>
        <span className="block text-[11px] text-ink-400">
          Road network from OpenStreetMap · {seconds}s
          {progress?.phase === 'waiting' &&
            seconds >= 10 &&
            ' · servers are busy, trying backups'}
        </span>
      </span>
      <button
        type="button"
        onClick={cancel}
        className="rounded-full p-1.5 text-ink-300 hover:bg-ink-700 hover:text-white"
        aria-label="Cancel download">
        <X className="size-4" />
      </button>
    </div>
  );
}
