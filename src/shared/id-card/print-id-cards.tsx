'use client';

import type { ComponentProps } from 'react';
import { usePrint } from '@/shared/print/use-print';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import type { IdCardContent } from './draw';

export function PrintIdCards({ cards, label, name, ...button }: { cards: readonly IdCardContent[]; label: string; name: string } & Pick<ComponentProps<typeof Button>, 'size' | 'variant'>) {
  const { busy, print } = usePrint();
  return (
    <Button
      {...button}
      disabled={busy}
      onClick={() =>
        void print(name, async () => {
          const { IdCardsPdf } = await import('./id-card-pdf');
          return <IdCardsPdf cards={cards} />;
        })
      }
    >
      <Icon name="print" />
      {label}
    </Button>
  );
}
