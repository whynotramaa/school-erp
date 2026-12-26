import type { Metadata } from 'next';
import { getOwnFamilies } from '@/features/fees/queries';
import { paymentModeNames } from '@/features/fees/receipt';
import { requirePage } from '@/shared/access/session';
import { formatBs, formatMonth } from '@/shared/calendar';
import { Amount } from '@/shared/layout/amount';
import { DataTable } from '@/shared/layout/data-table';
import { TextLink } from '@/shared/layout/text-link';
import { add, formatAmount, formatMoney } from '@/shared/money';
import { Badge } from '@/shared/ui/badge';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';
import { Stat } from '@/shared/ui/stat';

export const metadata: Metadata = { title: 'Fees' };

export default async function FamilyFeesPage() {
  const actor = await requirePage('children.view');
  const families = await getOwnFamilies(actor);
  const due = add(...families.flatMap((family) => family.children.map((child) => child.due)));
  const credit = add(...families.map((family) => family.credit));
  return (
    <Page>
      <PageHeader
        title="Fees"
        note="Pay at the school office."
      />
      <div className="grid gap-4">
        <Stat label={due > 0 ? 'You owe' : 'Your fees'} icon="invoices" tone={due > 0 ? 'honey' : 'mint'} value={due > 0 ? formatMoney(due) : 'All paid'} />
        {credit > 0 && <Stat label="Kept for the next invoice" icon="fees" tone="mint" value={formatMoney(credit)} />}
        {families.flatMap((family) => family.children).map((child) => (
          <Card key={child.id}>
            <CardHeader title={child.name} note={child.code} />
            <DataTable
              rows={child.lines.filter((line) => line.due > 0)}
              rowKey={(line) => line.lineId}
              empty="Nothing is due."
              columns={[
                {
                  head: 'Fee',
                  cell: (line) => (
                    <>
                      <span className="block">{line.description}</span>
                      <TextLink href={`/family/invoices/${line.invoiceId}`} className="text-sm">
                        Invoice for {formatMonth(line.month)}
                      </TextLink>
                    </>
                  ),
                  total: 'Total',
                },
                { head: 'Due, ₹', cell: (line) => formatAmount(line.due), numeric: true, total: formatAmount(child.due) },
              ]}
            />
          </Card>
        ))}
        <Card>
          <CardHeader title="Payments" />
          <DataTable
            rows={families.flatMap((family) => family.payments).filter((payment) => payment.receiptId)}
            rowKey={(payment) => payment.id}
            empty="No payments yet."
            columns={[
              {
                head: 'Receipt',
                cell: (payment) => (
                  <>
                    <TextLink href={`/family/receipts/${payment.receiptId}`} className="whitespace-nowrap">
                      {payment.number}
                    </TextLink>
                    {payment.reversedOn && (
                      <span className="mt-1 block">
                        <Badge variant="cancelled">Cancelled</Badge>
                      </span>
                    )}
                  </>
                ),
              },
              { head: 'Date', cell: (payment) => formatBs(payment.receivedOn) },
              { head: 'Paid by', cell: (payment) => paymentModeNames[payment.mode], wide: true },
              { head: '₹', cell: (payment) => <Amount value={payment.amount} cancelled={payment.reversedOn !== null} />, numeric: true },
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
