import type { Metadata } from 'next';
import { getStatement } from '@/features/fees/queries';
import { orNotFound, pageId, requirePage } from '@/shared/access/session';
import { dateOf, formatBs } from '@/shared/calendar';
import { DataTable } from '@/shared/layout/data-table';
import { add, formatAmount, formatMoney } from '@/shared/money';
import { Card } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Statement' };

export default async function StatementPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePage('fees.collect');
  const { student, entries } = await orNotFound(getStatement(actor, pageId((await params).id)));
  return (
    <Page>
      <PageHeader
        back={{ href: `/fees/families/${student.familyId}`, label: 'Family account' }}
        title={`Statement for ${student.name}`}
        note={`${student.code}. Every charge, waiver, payment and reversal. Dues are ${formatMoney(add(...entries.map((entry) => entry.amount)))}.`}
      />
      <Card>
        <DataTable
          rows={entries}
          rowKey={(entry) => entry.id}
          empty="Nothing has been charged yet."
          columns={[
            { head: 'Date', cell: (entry) => formatBs(dateOf(entry.postedAt)) },
            { head: 'Entry', cell: (entry) => entry.description },
            { head: 'Charged, ₹', cell: (entry) => (entry.amount > 0 ? formatAmount(entry.amount) : ''), numeric: true },
            { head: 'Paid or waived, ₹', cell: (entry) => (entry.amount < 0 ? formatAmount(-entry.amount) : ''), numeric: true },
          ]}
        />
      </Card>
    </Page>
  );
}
