import {TriangleAlert} from 'lucide-react';
import {cx} from '../lib/cx';
import {ALGORITHMS, getAlgorithm} from '../lib/algorithms';
import type {AlgorithmId} from '../lib/types';
import {Panel} from './ui';

export function AlgorithmPicker({
  value,
  onChange,
  warning,
  costLabel = 'cheapest path',
}: {
  value: AlgorithmId;
  onChange: (id: AlgorithmId) => void;
  warning?: string | null;
  /** What "optimal" means in this context, e.g. "shortest route". */
  costLabel?: string;
}) {
  const algorithm = getAlgorithm(value);
  return (
    <Panel title="Algorithm">
      <div
        role="radiogroup"
        aria-label="Algorithm"
        className="grid grid-cols-2 gap-1.5">
        {ALGORITHMS.map(a => (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={a.id === value}
            onClick={() => onChange(a.id)}
            className={cx(
              'rounded-lg px-3 py-2 text-left text-sm transition-colors',
              a.id === value
                ? 'bg-cyan-400/15 text-cyan-200 ring-1 ring-cyan-400/60'
                : 'bg-ink-900/70 text-ink-300 ring-1 ring-ink-700 hover:text-slate-100 hover:ring-ink-600',
            )}>
            {a.name}
          </button>
        ))}
      </div>
      <div className="space-y-2.5 rounded-xl bg-ink-900/70 p-3 ring-1 ring-ink-700">
        <p className="text-[13px] leading-relaxed text-ink-300">
          {algorithm.description}
        </p>
        <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
          <span
            className={cx(
              'rounded-full px-2 py-0.5',
              algorithm.weighted
                ? 'bg-orange-400/15 text-orange-300'
                : 'bg-ink-800 text-ink-400',
            )}>
            {algorithm.weighted ? 'Cost-aware' : 'Ignores costs'}
          </span>
          <span
            className={cx(
              'rounded-full px-2 py-0.5',
              algorithm.optimal && algorithm.weighted
                ? 'bg-emerald-400/15 text-emerald-300'
                : algorithm.optimal
                  ? 'bg-sky-400/15 text-sky-300'
                  : 'bg-ink-800 text-ink-400',
            )}>
            {algorithm.optimal
              ? algorithm.weighted
                ? `Finds the ${costLabel}`
                : 'Fewest steps'
              : 'No guarantees'}
          </span>
        </div>
        {warning && (
          <p className="flex gap-1.5 text-xs text-amber-300/90">
            <TriangleAlert className="mt-px size-3.5 shrink-0" />
            {warning}
          </p>
        )}
      </div>
    </Panel>
  );
}
