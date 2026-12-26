import type { Metadata } from 'next';
import { ChangeDetails } from '@/features/accounts/components/change-details';
import { listAudit } from '@/features/accounts/queries';
import { requirePage } from '@/shared/access/session';
import { formatInstant } from '@/shared/calendar';
import { DataTable } from '@/shared/layout/data-table';
import { Filters } from '@/shared/layout/filters';
import { Pager } from '@/shared/layout/pager';
import { pageNumber, readQuery, type SearchParams } from '@/shared/layout/query';
import { Card } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Change history' };

const actionText = (action: string): string => {
  const words = action.replace(/[._]/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export default async function AuditPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('audit.view');
  const query = await readQuery(searchParams);
  const search = query('search');
  const page = pageNumber(query('page'));
  const { rows, hasMore } = await listAudit(actor, search, page);
  return (
    <Page>
      <PageHeader title="Change history" note="Who changed what, when and why. Nobody can edit or delete this, including the Admin." />
      <Filters path="/audit" fields={[{ name: 'search', label: 'Person, action or record', value: search }]} />
      <Card>
        <DataTable
          rows={rows}
          rowKey={(row) => row.id}
          empty="Nothing matches."
          columns={[
            { head: 'When', cell: (row) => formatInstant(row.at) },
            { head: 'Who', cell: (row) => row.actorName ?? 'System' },
            {
              head: 'Change',
              cell: (row) => (
                <>
                  {actionText(row.action)}
                  <div className="md:hidden">
                    <ChangeDetails before={row.before} after={row.after} />
                  </div>
                </>
              ),
            },
            { head: 'Reason', cell: (row) => row.reason, wide: true },
            { head: 'Details', cell: (row) => <ChangeDetails before={row.before} after={row.after} />, wide: true },
          ]}
        />
      </Card>
      <Pager path="/audit" query={{ search }} page={page} hasMore={hasMore} />
    </Page>
  );
}
