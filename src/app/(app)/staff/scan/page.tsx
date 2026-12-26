import type { Metadata } from 'next';
import { CardScanner } from '@/features/staff/components/card-scanner';
import { staffOnDay } from '@/features/staff/queries';
import { requirePage } from '@/shared/access/session';
import { formatTime, today } from '@/shared/calendar';
import { DataTable } from '@/shared/layout/data-table';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Staff check-in' };

export default async function ScanPage() {
  const actor = await requirePage('staff.scan');
  const people = await staffOnDay(actor, today());
  const arrived = people.filter((person) => person.arrivedAt);
  return (
    <Page>
      <PageHeader title="Staff check-in" note="The first scan of the day is the arrival. A scan at least 5 minutes later is the departure." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <CardScanner />
        <Card>
          <CardHeader title={`${arrived.length} of ${people.length} arrived`} />
          <DataTable
            rows={people}
            rowKey={(person) => person.id}
            empty="No staff yet."
            columns={[
              { head: 'Name', cell: (person) => person.name },
              { head: 'Arrived', cell: (person) => person.arrivedAt && formatTime(person.arrivedAt) },
              { head: 'Left', cell: (person) => person.departedAt && formatTime(person.departedAt) },
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
