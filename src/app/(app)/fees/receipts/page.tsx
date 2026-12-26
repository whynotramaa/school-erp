import type { Metadata } from 'next';
import { listReceipts } from '@/features/fees/queries';
import { paymentModeNames } from '@/features/fees/receipt';
import { requirePage } from '@/shared/access/session';
import { bsMonthOf, bsText, formatBs, monthStart, parseBsDate, today } from '@/shared/calendar';
import { Amount } from '@/shared/layout/amount';
import { DataTable } from '@/shared/layout/data-table';
import { Filters } from '@/shared/layout/filters';
import { Pager } from '@/shared/layout/pager';
import { pageNumber, readQuery, type SearchParams } from '@/shared/layout/query';
import { FeesNav } from '@/shared/layout/sections-nav';
import { TextLink } from '@/shared/layout/text-link';
import { Badge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Receipts' };

export default async function ReceiptsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('fees.collect');
  const query = await readQuery(searchParams);
  const search = query('search');
  const from = parseBsDate(query('from')) ?? monthStart(bsMonthOf(today()));
  const to = parseBsDate(query('to')) ?? today();
  const page = pageNumber(query('page'));
  const { rows, hasMore } = await listReceipts(actor, { search, from, to, page });
  return (
    <Page>
      <PageHeader title="Receipts" note="Cancelled receipts keep their number and stay in this list." />
      <FeesNav rules={actor.role === 'admin'} />
      <Filters
        path="/fees/receipts"
        fields={[
          { name: 'search', label: 'Family, receipt or reference', value: search },
          { name: 'from', label: 'From, B.S.', kind: 'date', value: bsText(from) },
          { name: 'to', label: 'To, B.S.', kind: 'date', value: bsText(to) },
        ]}
      />
      <Card>
        <DataTable
          rows={rows}
          rowKey={(receipt) => receipt.id}
          empty="No receipts between these days."
          columns={[
            {
              head: 'Receipt',
              cell: (receipt) => (
                <>
                  <TextLink href={`/fees/receipts/${receipt.id}`} className="whitespace-nowrap">
                    {receipt.number}
                  </TextLink>
                  <span className="block text-sm text-muted-foreground md:hidden">{formatBs(receipt.receivedOn)}</span>
                  {receipt.reversedOn && (
                    <span className="mt-1 block">
                      <Badge variant="cancelled">Cancelled</Badge>
                    </span>
                  )}
                </>
              ),
            },
            { head: 'Family', cell: (receipt) => receipt.content.familyName },
            { head: 'Date', cell: (receipt) => formatBs(receipt.receivedOn), wide: true },
            { head: 'Paid by', cell: (receipt) => [paymentModeNames[receipt.mode], receipt.reference].filter(Boolean).join(', '), wide: true },
            { head: 'Received by', cell: (receipt) => receipt.receivedBy, wide: true },
            { head: '₹', cell: (receipt) => <Amount value={receipt.amount} cancelled={receipt.reversedOn !== null} />, numeric: true },
          ]}
        />
      </Card>
      <Pager path="/fees/receipts" query={{ search, from: bsText(from), to: bsText(to) }} page={page} hasMore={hasMore} />
    </Page>
  );
}
