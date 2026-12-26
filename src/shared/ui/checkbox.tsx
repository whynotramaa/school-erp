'use client';

import { cn } from 'cn';
import { Checkbox as CheckboxPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';

function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root data-slot="checkbox" className={cn('box', className)} {...props}>
      <svg viewBox="0 0 14 14" aria-hidden="true">
        <path d="M3 7.3l2.6 2.6L11 4.4" />
      </svg>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
