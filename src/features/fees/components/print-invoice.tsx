'use client';

import type { Letterhead } from '@/shared/print/letterhead';
import { usePrint } from '@/shared/print/use-print';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import type { InvoiceSheet } from './invoice-pdf';

export function PrintInvoice({ school, invoice }: { school: Letterhead; invoice: InvoiceSheet }) {
  const { busy, print } = usePrint();
  const make = async () => {
    const { InvoicePdf } = await import('./invoice-pdf');
    return <InvoicePdf school={school} invoice={invoice} />;
  };
  return (
    <Button disabled={busy} onClick={() => void print(`invoice-${invoice.studentCode}-${invoice.month}`, make)}>
      <Icon name="print" />
      Print invoice
    </Button>
  );
}
