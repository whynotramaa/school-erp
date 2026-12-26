import type { Metadata } from 'next';
import Link from 'next/link';
import { listDues } from '@/features/fees/queries';
import { requirePage } from '@/shared/access/session';
import { TinyBar } from '@/shared/charts/tiny-bar';
import { DataTable } from '@/shared/layout/data-table';
import { readQuery, type SearchParams } from '@/shared/layout/query';
import { FeesNav } from '@/shared/layout/sections-nav';
import { TextLink } from '@/shared/layout/text-link';
import { add, formatAmount, formatMoney } from '@/shared/money';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Fees' };

export default async function DuesPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('fees.collect');
  const sort = (await readQuery(searchParams))('sort') || '-due';
  const dues = await listDues(actor);
  const most = dues[0]?.due ?? 0;
  const turn = sort.startsWith('-') ? -1 : 1;
  const rows = dues.toSorted((first, second) => turn * (sort.endsWith('name') ? first.name.localeCompare(second.name) : first.due - second.due));
  const total = add(...dues.map((family) => family.due));
  return (
    <Page>
      <PageHeader
        title="Fees"
        note={`${dues.length} families owe ${formatMoney(total)}.`}
        actions={
          <Button asChild variant="accent">
            <Link href="/fees/collect">Collect fees</Link>
          </Button>
        }
      />
      <FeesNav rules={actor.role === 'admin'} />
      <Card>
        <DataTable
          rows={rows}
          rowKey={(family) => family.id}
          empty="No family owes anything."
          sort={{ path: '/fees', query: {}, value: sort }}
          columns={[
            {
              head: 'Family',
              sort: 'name',
              cell: (family) => (
                <>
                  <TextLink href={`/fees/families/${family.id}`}>{family.name}</TextLink>
                  <span className="block text-sm text-muted-foreground">{family.children.map((child) => child.name).join(', ')}</span>
                  <TinyBar value={family.due} max={most} tone="honey" />
                </>
              ),
              total: 'Total',
            },
            { head: 'Phone', cell: (family) => family.phone || 'None', wide: true },
            { head: 'Dues, ₹', sort: 'due', cell: (family) => formatAmount(family.due), numeric: true, total: formatAmount(total) },
          ]}
        />
      </Card>
    </Page>
  );
}
