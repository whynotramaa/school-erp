import { cn } from 'cn';
import type { ReactNode } from 'react';

export function Swap<Key extends string>({
  active,
  items,
  align = 'center',
  className,
}: {
  active: Key;
  items: Record<Key, ReactNode>;
  align?: 'start' | 'center' | 'end';
  className?: string;
}) {
  const keys = Object.keys(items) as Key[];
  const current = keys.indexOf(active);
  return (
    <span className={cn('swap', className)} data-align={align}>
      {keys.map((key, index) => (
        <span key={key} aria-hidden={key !== active} data-at={index < current ? 'before' : index > current ? 'after' : 'here'}>
          {items[key]}
        </span>
      ))}
    </span>
  );
}
