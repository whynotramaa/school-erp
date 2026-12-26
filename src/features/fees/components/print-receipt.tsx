'use client';

import { markPrinted } from '@/features/fees/actions';
import type { ReceiptContent } from '@/features/fees/receipt';
import { callAction } from '@/shared/forms/use-action';
import type { Letterhead } from '@/shared/print/letterhead';
import { usePrint } from '@/shared/print/use-print';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import type { PaperSize } from './receipt-pdf';

export function PrintReceipt({
  id,
  number,
  content,
  school,
  cancelled,
  office,
}: {
  id: string;
  number: string;
  content: ReceiptContent;
  school: Letterhead;
  cancelled: boolean;
  office: boolean;
}) {
  const { busy, print } = usePrint();
  const make = async (size: PaperSize) => {
    const { ReceiptPdf } = await import('./receipt-pdf');
    const printed = office ? await callAction(() => markPrinted({ receiptId: id })) : null;
    if (printed && !printed.ok) throw new Error('print refused');
    const mark = cancelled ? 'Cancelled' : 'Copy';
    return <ReceiptPdf size={size} school={school} number={number} content={content} mark={!cancelled && printed?.ok && !printed.data.copy ? '' : mark} />;
  };
  return (
    <>
      <Button disabled={busy} onClick={() => void print(number, () => make('A5'))}>
        <Icon name="print" />
        Print A5
      </Button>
      <Button variant="secondary" disabled={busy} onClick={() => void print(number, () => make('A6'))}>
        Print A6
      </Button>
    </>
  );
}
