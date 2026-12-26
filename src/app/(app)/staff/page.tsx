import type { Metadata } from 'next';
import Link from 'next/link';
import { addStaff } from '@/features/staff/actions';
import { dayPartNames, staffFields } from '@/features/staff/fields';
import { listStaff, staffOnDay } from '@/features/staff/queries';
import { requirePage } from '@/shared/access/session';
import { bsText, formatDate, formatTime, parseBsDate, today } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { Filters } from '@/shared/layout/filters';
import { readQuery, type SearchParams } from '@/shared/layout/query';
import { TextLink } from '@/shared/layout/text-link';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Staff' };

export default async function StaffPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('staff.manage');
  const query = await readQuery(searchParams);
  const date = parseBsDate(query('date')) ?? today();
  const sort = query('sort');
  const [people, day] = await Promise.all([listStaff(actor), staffOnDay(actor, date)]);
  const turn = sort === '-name' ? -1 : 1;
  const shown = sort ? people.toSorted((first, second) => turn * first.name.localeCompare(second.name)) : people;
  const dayOf = new Map(day.map((person) => [person.id, person]));
  return (
    <Page>
      <PageHeader
        title="Staff"
        note={formatDate(date)}
        actions={
          <>
            <ActionDialog
              trigger="Add staff"
              variant="accent"
              title="Add a staff member"
              action={addStaff}
              fields={[...staffFields(), { name: 'teacherAccount', label: 'This person teaches. Make a teacher account.', kind: 'checkbox', wide: true }]}
              submit="Add staff"
            />
            <Button asChild variant="secondary">
              <Link href="/staff/scan">Scan cards</Link>
            </Button>
          </>
        }
      />
      <div className="grid gap-4">
        <Filters path="/staff" fields={[{ name: 'date', label: 'Day, B.S.', kind: 'date', value: bsText(date) }]} />
        <Card>
          <CardHeader title={`${people.filter((person) => !person.endedOn).length} working here`} />
          <DataTable
            rows={shown}
            sort={{ path: '/staff', query: { date: bsText(date) }, value: sort }}
            rowKey={(person) => person.id}
            empty="Add the first staff member."
            columns={[
              {
                head: 'Name',
                sort: 'name',
                cell: (person) => (
                  <>
                    <TextLink href={`/staff/${person.id}`}>{person.name}</TextLink>
                    <span className="block text-sm text-muted-foreground">
                      {person.code}, {person.position}
                    </span>
                  </>
                ),
              },
              {
                head: 'Day',
                cell: (person) => {
                  if (person.endedOn && person.endedOn < date) return 'Left the school';
                  const part = dayOf.get(person.id)?.dayPart;
                  return part ? dayPartNames[part] : 'Not checked in';
                },
              },
              { head: 'Arrived', cell: (person) => { const at = dayOf.get(person.id)?.arrivedAt; return at && formatTime(at); }, wide: true },
              { head: 'Left', cell: (person) => { const at = dayOf.get(person.id)?.departedAt; return at && formatTime(at); }, wide: true },
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
