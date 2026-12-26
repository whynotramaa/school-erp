import type { Metadata } from 'next';
import { ReceiptScreen } from '@/features/fees/components/receipt-screen';
import { requirePage } from '@/shared/access/session';

export const metadata: Metadata = { title: 'Receipt' };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  return <ReceiptScreen actor={await requirePage('children.view')} id={(await params).id} />;
}
