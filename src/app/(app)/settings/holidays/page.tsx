import type { Metadata } from 'next';
import { addHoliday, removeHoliday } from '@/features/school/actions';
import { listHolidays, listYears } from '@/features/school/queries';
import { requirePage } from '@/shared/access/session';
import { formatDate, weekdayName, weekdayOf } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { SettingsNav } from '@/shared/layout/sections-nav';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Holidays' };

export default async function HolidaysPage() {
  await requirePage('settings.manage');
  const years = await listYears();
  const [last, first] = [years[0], years.at(-1)];
  const holidays = first && last ? await listHolidays(first.startsOn, last.endsOn) : [];
  return (
    <Page>
      <PageHeader title="Holidays" note="Holidays have no attendance and do not count as working days in payroll. The weekly holiday is under School." />
      <SettingsNav />
      <Card>
        <CardHeader
          title={`${holidays.length} holidays`}
          action={
            <ActionDialog
              trigger="Add a holiday"
              size="sm"
              title="Add a holiday"
              action={addHoliday}
              fields={[
                { name: 'date', label: 'Date, B.S.', kind: 'date' },
                { name: 'name', label: 'Name', hint: 'Such as Dashain' },
              ]}
              submit="Add holiday"
            />
          }
        />
        <DataTable
          rows={holidays.toReversed()}
          rowKey={(holiday) => holiday.id}
          empty="No holidays yet."
          columns={[
            { head: 'Date', cell: (holiday) => formatDate(holiday.date) },
            { head: 'Day', cell: (holiday) => weekdayName(weekdayOf(holiday.date)), wide: true },
            { head: 'Name', cell: (holiday) => holiday.name },
            {
              head: 'Change',
              actions: true,
              cell: (holiday) => (
                <ActionDialog
                  trigger="Remove"
                  size="sm"
                  title={`Remove ${holiday.name}?`}
                  description="Teachers can then take attendance for that day."
                  action={removeHoliday}
                  fixed={{ id: holiday.id }}
                  submit="Remove holiday"
                  destructive
                />
              ),
            },
          ]}
        />
      </Card>
    </Page>
  );
}
