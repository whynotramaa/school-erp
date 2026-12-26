import type { Metadata } from 'next';
import { InvoiceScreen } from '@/features/fees/components/invoice-screen';
import { requirePage } from '@/shared/access/session';

export const metadata: Metadata = { title: 'Invoice' };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return <InvoiceScreen actor={await requirePage('fees.invoice')} id={(await params).id} />;
}
