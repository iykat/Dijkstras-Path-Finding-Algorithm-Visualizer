import {Check, Grid3x3, Link2, Map as MapIcon} from 'lucide-react';
import {useState} from 'react';
import {Button, Segmented} from './ui';

export type Mode = 'grid' | 'map';

const REPO_URL =
  'https://github.com/iykat/Dijkstras-Path-Finding-Algorithm-Visualizer';

const MODES = [
  {value: 'grid' as Mode, label: 'Grid', icon: <Grid3x3 className="size-4" />},
  {
    value: 'map' as Mode,
    label: 'City map',
    icon: <MapIcon className="size-4" />,
  },
];

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-ink-800" />
      <path
        d="M8 24V14h8V8h8"
        fill="none"
        stroke="var(--color-path)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="24" r="3.5" fill="var(--color-start)" />
      <circle cx="24" cy="8" r="3.5" fill="var(--color-end)" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-5" fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function Header({
  mode,
  onModeChange,
  getShareHash,
}: {
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  /** Builds the URL hash describing what is on screen. */
  getShareHash: () => string;
}) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    window.history.replaceState(null, '', getShareHash());
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be unavailable (e.g. insecure context); the URL bar
      // still holds the link.
    }
  };

  return (
    <header className="relative z-20 flex items-center justify-between gap-3 border-b border-ink-800 bg-ink-950/60 px-3 py-2.5 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Logo />
        <div className="hidden min-w-0 md:block">
          <h1 className="truncate text-base leading-tight font-semibold text-white">
            Pathfinding Visualizer
          </h1>
          <p className="truncate text-xs text-ink-400">
            Watch search algorithms find their way.
          </p>
        </div>
      </div>
      <div className="w-56 sm:w-64">
        <Segmented
          label="View"
          options={MODES}
          value={mode}
          onChange={onModeChange}
        />
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          onClick={share}
          title="Copy a link to what's on screen">
          {copied ? (
            <Check className="size-4 text-emerald-400" />
          ) : (
            <Link2 className="size-4" />
          )}
          <span className="hidden lg:inline">
            {copied ? 'Link copied' : 'Share'}
          </span>
        </Button>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="hidden rounded-lg p-2 text-ink-300 transition-colors hover:bg-ink-800 hover:text-white sm:block"
          aria-label="Source code on GitHub">
          <GitHubIcon />
        </a>
      </div>
    </header>
  );
}
