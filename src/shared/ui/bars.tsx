import { cn } from 'cn';
import { Fragment } from 'react';
import { toneBar, toneWash, type Tone } from './tone';

export function Bars({ items, tone = 'sky' }: { items: readonly { label: string; value: number; shown?: string }[]; tone?: Tone }) {
  const most = Math.max(1, ...items.map((item) => item.value));
  return (
    <div className="grid grid-cols-[minmax(72px,auto)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
      {items.map((item) => (
        <Fragment key={item.label}>
          <span className="max-w-[160px]">{item.label}</span>
          <span aria-hidden="true" className={cn('h-4 rounded-r-[4px]', toneWash[tone])}>
            <span className={cn('block h-full rounded-r-[4px]', toneBar[tone])} style={{ width: `${(item.value / most) * 100}%` }} />
          </span>
          <span className="text-right tabular-nums">{item.shown ?? item.value.toLocaleString('en-IN')}</span>
        </Fragment>
      ))}
    </div>
  );
}
