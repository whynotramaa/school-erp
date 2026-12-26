import { cn } from 'cn';
import type { CSSProperties } from 'react';

const figures = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function RollingNumber({ value, digits, className }: { value: number; digits: number; className?: string }) {
  const shown = String(value).padStart(digits, ' ').split('');
  return (
    <span className={cn('odo tabular-nums', className)}>
      <span className="sr-only">{value.toLocaleString('en-IN')}</span>
      {shown.map((digit, index) => {
        const place = shown.length - index;
        const off = digit === ' ' && 'off';
        return (
          <span key={place} aria-hidden="true">
            <span className={cn('odo-d', off)}>
              <span style={{ '--d': Number(digit) } as CSSProperties}>
                {figures.map((figure) => (
                  <i key={figure}>{figure}</i>
                ))}
              </span>
            </span>
            {place > 3 && place % 2 === 0 && <span className={cn('odo-s', off && 'opacity-0')}>,</span>}
          </span>
        );
      })}
    </span>
  );
}
