import Link from 'next/link';
import { getReceipt } from '@/features/fees/queries';
import { letterhead } from '@/features/school/queries';
import type { Actor } from '@/shared/access/actor';
import { orNotFound, pageId } from '@/shared/access/session';
import { formatDate } from '@/shared/calendar';
import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Page, PageHeader } from '@/shared/ui/page';
import { PrintReceipt } from './print-receipt';
import { ReceiptView } from './receipt-view';

export async function ReceiptScreen({ actor, id }: { actor: Actor; id: string }) {
  const office = actor.role !== 'parent';
  const [receipt, school] = await Promise.all([orNotFound(getReceipt(actor, pageId(id))), letterhead()]);
  return (
    <Page>
      <PageHeader
        back={office ? { href: '/fees/receipts', label: 'Receipts' } : { href: '/family/fees', label: 'Fees' }}
        title={receipt.number}
        note={`Family of ${receipt.content.familyName}, ${formatDate(receipt.content.receivedOn)}`}
        actions={
          <>
            <PrintReceipt
              id={receipt.id}
              number={receipt.number}
              content={receipt.content}
              school={school}
              cancelled={receipt.reversedOn !== null}
              office={office}
            />
            {office && (
              <Button asChild variant="secondary">
                <Link href={`/fees/families/${receipt.familyId}`}>Family account</Link>
              </Button>
            )}
          </>
        }
      />
      {receipt.reversedOn && (
        <Alert variant="problem" title={`Cancelled on ${formatDate(receipt.reversedOn)}`} className="mb-4">
          {receipt.reversalReason}
        </Alert>
      )}
      <ReceiptView content={receipt.content} />
    </Page>
  );
}
