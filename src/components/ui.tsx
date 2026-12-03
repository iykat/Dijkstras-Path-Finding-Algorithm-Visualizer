import type {ButtonHTMLAttributes, ReactNode} from 'react';
import {cx} from '../lib/cx';

export function Panel({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('space-y-3', className)}>
      <h2 className="text-[11px] font-semibold tracking-[0.14em] text-ink-400 uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-cyan-400 text-ink-950 hover:bg-cyan-300 shadow-[0_0_24px_-6px] shadow-cyan-400/60 font-semibold',
  secondary:
    'bg-ink-800 text-slate-200 hover:bg-ink-700 ring-1 ring-inset ring-ink-600/70',
  ghost: 'text-ink-300 hover:bg-ink-800 hover:text-slate-100',
};

export function Button({
  variant = 'secondary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {variant?: Variant}) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors disabled:pointer-events-none disabled:opacity-40',
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  title?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-ink-900/80 p-1 ring-1 ring-ink-700">
      {options.map(option => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={cx(
              'inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-sm transition-colors',
              selected
                ? 'bg-ink-700 text-white shadow ring-1 ring-ink-600'
                : 'text-ink-300 hover:text-slate-100',
            )}>
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Kbd({children}: {children: ReactNode}) {
  return (
    <kbd className="rounded border border-ink-600 bg-ink-800 px-1.5 py-0.5 font-mono text-[11px] text-ink-300">
      {children}
    </kbd>
  );
}

export function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="min-w-0 rounded-xl bg-ink-900/70 px-3 py-2 ring-1 ring-ink-700">
      <div className="truncate text-[11px] tracking-wide text-ink-400 uppercase">
        {label}
      </div>
      <div
        className={cx(
          'truncate font-mono text-lg font-semibold tabular-nums',
          accent ?? 'text-white',
        )}>
        {value}
      </div>
    </div>
  );
}
