import type { ReactNode } from 'react';

export type Fact = { label: string; value: ReactNode };

export function Facts({ items }: { items: readonly Fact[] }) {
  return (
    <dl className="divide-y">
      {items.map((item) => (
        <div key={item.label} className="flex min-h-12 items-center justify-between gap-4 px-inset py-2 md:justify-start">
          <dt className="shrink-0 text-muted-foreground md:w-[160px]">{item.label}</dt>
          <dd className="min-w-0 text-right md:text-left data-empty:text-faint break-words tabular-nums" data-empty={item.value === 'None' ? '' : undefined}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
