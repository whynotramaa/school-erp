'use client';

import type { ComponentProps } from 'react';
import type { ReportCardContent } from '@/features/exams/report-card';
import type { Letterhead } from '@/shared/print/letterhead';
import { usePrint } from '@/shared/print/use-print';
import { Button } from '@/shared/ui/button';

export function PrintReportCards({
  school,
  cards,
  label,
  variant = 'secondary',
  size = 'default',
}: Pick<ComponentProps<typeof Button>, 'variant' | 'size'> & { school: Letterhead; cards: readonly ReportCardContent[]; label: string }) {
  const { busy, print } = usePrint();
  const make = async () => {
    const { ReportCardPdf } = await import('./report-card-pdf');
    return <ReportCardPdf school={school} cards={cards} />;
  };
  return (
    <Button variant={variant} size={size} disabled={busy} onClick={() => void print('report-card', make)}>
      {label}
    </Button>
  );
}
