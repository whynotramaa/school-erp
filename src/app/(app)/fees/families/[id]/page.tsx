import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { addCharges, reversePayment } from '@/features/fees/actions';
import { chargeFields } from '@/features/fees/fields';
import { feeTable, getFamilyAccount } from '@/features/fees/queries';
import { paymentModeNames } from '@/features/fees/receipt';
import { orNotFound, pageId, requirePage } from '@/shared/access/session';
import { formatBs, formatMonth } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { Amount } from '@/shared/layout/amount';
import { DataTable, type Column } from '@/shared/layout/data-table';
import { TextLink } from '@/shared/layout/text-link';
import { add, formatAmount, formatMoney } from '@/shared/money';
import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader, Section } from '@/shared/ui/page';
import { Stat } from '@/shared/ui/stat';

export const metadata: Metadata = { title: 'Family account' };

type Payment = Awaited<ReturnType<typeof getFamilyAccount>>['payments'][number];

const reversal: Column<Payment> = {
  head: 'Change',
  actions: true,
  cell: (payment) =>
    !payment.reversedOn && (
      <ActionDialog
        trigger="Reverse"
        size="sm"
        title={`Reverse ${formatMoney(payment.amount)}?`}
        description="The receipt keeps its number and is marked cancelled. The dues it paid open again."
        action={reversePayment}
        fixed={{ paymentId: payment.id }}
        fields={[{ name: 'reason', label: 'Reason', kind: 'longText' }]}
        submit="Hold to reverse"
        hold
      />
    ),
};

export default async function FamilyAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePage('fees.collect');
  const isAdmin = actor.role === 'admin';
  const [family, { heads }] = await Promise.all([orNotFound(getFamilyAccount(actor, pageId((await params).id))), feeTable(actor)]);
  if (family.mergedInto) redirect(`/fees/families/${family.mergedInto}`);
  const due = add(...family.children.map((child) => child.due));
  return (
    <Page>
      <PageHeader
        back={{ href: '/fees', label: 'Fees' }}
        title={`Family of ${family.name}`}
        actions={
          <>
            {isAdmin && (
              <Button asChild variant="secondary">
                <Link href={`/families/${family.id}`}>Parents and children</Link>
              </Button>
            )}
            <Button asChild variant="accent">
              <a href={`/fees/collect#${family.id}`}>Collect fees</a>
            </Button>
          </>
        }
      />
      {family.hasPendingMatch && (
        <Alert variant="waiting" title="A sibling match is waiting for this family" className="mb-4">
          {isAdmin ? <TextLink href="/families">Decide it</TextLink> : 'Ask the Admin to decide it. The sibling waiver may change.'}
        </Alert>
      )}
      <div className="grid gap-4 pb-8 sm:grid-cols-2">
        <Stat label="Family dues" icon="invoices" tone={due > 0 ? 'honey' : 'mint'} value={due > 0 ? formatMoney(due) : 'All paid'} />
        {family.credit > 0 && <Stat label="Credit for the next invoice" icon="fees" tone="mint" value={formatMoney(family.credit)} />}
      </div>
      <Section title="Children">
        {family.children.map((child) => (
          <Card key={child.id}>
            <CardHeader
              title={child.name}
              note={`${child.code}, dues ${formatMoney(child.due)}`}
              action={
                <div className="flex flex-wrap gap-2">
                  <ActionDialog
                    trigger="Add a charge"
                    size="sm"
                    title={`Charge ${child.name}`}
                    action={addCharges}
                    fixed={{ target: 'student', studentId: child.id }}
                    fields={chargeFields(heads)}
                    submit="Add charge"
                  />
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/fees/students/${child.id}`}>Statement</Link>
                  </Button>
                </div>
              }
            />
            {child.lines.some((line) => line.due > 0) && (
              <DataTable
                rows={child.lines.filter((line) => line.due > 0)}
                rowKey={(line) => line.lineId}
                empty=""
                columns={[
                  { head: 'Month', cell: (line) => <TextLink href={`/fees/invoices/${line.invoiceId}`}>{formatMonth(line.month)}</TextLink> },
                  { head: 'Fee', cell: (line) => line.description },
                  { head: 'Charged', cell: (line) => formatAmount(line.charged), numeric: true, wide: true },
                  { head: 'Waived', cell: (line) => formatAmount(line.waived), numeric: true, wide: true },
                  { head: 'Due, ₹', cell: (line) => formatAmount(line.due), numeric: true, total: formatAmount(child.due) },
                ]}
              />
            )}
          </Card>
        ))}
      </Section>
      <Section title="Payments">
        <Card>
          <DataTable
            rows={family.payments}
            rowKey={(payment) => payment.id}
            empty="No payments yet."
            columns={[
              {
                head: 'Receipt',
                cell: (payment) => (
                  <>
                    {payment.receiptId ? (
                      <TextLink href={`/fees/receipts/${payment.receiptId}`} className="whitespace-nowrap">
                        {payment.number}
                      </TextLink>
                    ) : (
                      'Opening balance'
                    )}
                    <span className="block text-sm text-muted-foreground md:hidden">{formatBs(payment.receivedOn)}</span>
                    {payment.reversedOn && (
                      <span className="mt-1 block text-sm text-muted-foreground">
                        <Badge variant="cancelled" className="mr-2">Cancelled</Badge>
                        {payment.reversalReason}
                      </span>
                    )}
                  </>
                ),
              },
              { head: 'Date', cell: (payment) => formatBs(payment.receivedOn), wide: true },
              { head: 'Paid by', cell: (payment) => [paymentModeNames[payment.mode], payment.reference].filter(Boolean).join(', '), wide: true },
              { head: '₹', cell: (payment) => <Amount value={payment.amount} cancelled={payment.reversedOn !== null} />, numeric: true },
              ...(isAdmin ? [reversal] : []),
            ]}
          />
        </Card>
      </Section>
    </Page>
  );
}
