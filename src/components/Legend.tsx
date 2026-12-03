import {Flag, ChevronsRight} from 'lucide-react';

const ITEMS = [
  {
    label: 'Start',
    swatch: 'cell cell-start',
    icon: <ChevronsRight className="size-[62%]" strokeWidth={2.75} />,
  },
  {
    label: 'End',
    swatch: 'cell cell-end',
    icon: <Flag className="size-[62%]" strokeWidth={2.75} />,
  },
  {label: 'Wall', swatch: 'cell cell-wall'},
  {label: 'Weight', swatch: 'cell cell-weight'},
  {label: 'Frontier', swatch: 'cell cell-frontier'},
  {label: 'Visited', swatch: 'cell cell-visited'},
  {label: 'Path', swatch: 'cell cell-path'},
];

export function Legend() {
  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-ink-300">
      {ITEMS.map(item => (
        <li key={item.label} className="flex items-center gap-2">
          <span
            className={`${item.swatch} size-4 animate-none! cursor-default! rounded-sm ring-1 ring-ink-600`}
            aria-hidden>
            {item.icon}
          </span>
          {item.label}
        </li>
      ))}
    </ul>
  );
}
