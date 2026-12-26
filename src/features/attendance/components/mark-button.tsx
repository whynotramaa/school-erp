'use client';

import { cn } from 'cn';
import type { ComponentProps } from 'react';

type Mark = 'present' | 'absent';

const looks: Record<Mark, { short: string; on: string }> = {
  present: { short: 'P', on: 'border-transparent bg-sky text-tone-ink' },
  absent: { short: 'AB', on: 'border-transparent bg-rose text-tone-ink' },
};

export function MarkButton({ mark, on, className, ...props }: { mark: Mark; on: boolean } & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        'grid h-[44px] w-12 touch-manipulation place-items-center rounded-md border text-sm font-medium',
        on ? looks[mark].on : 'border-input text-muted-foreground hover:bg-secondary',
        className,
      )}
      {...props}
    >
      {looks[mark].short}
    </button>
  );
}
