import type { Metadata } from 'next';
import { addClass, addSection, addYear } from '@/features/school/actions';
import { listClasses, listSections, listYears } from '@/features/school/queries';
import { requirePage } from '@/shared/access/session';
import { bsMonthOf, bsYearOf, formatDate, today } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { SettingsNav } from '@/shared/layout/sections-nav';
import { Card } from '@/shared/ui/card';
import { Page, PageHeader, Section } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Classes' };

export default async function ClassesPage() {
  await requirePage('settings.manage');
  const [years, classes] = await Promise.all([listYears(), listClasses()]);
  const sections = await Promise.all(years.map(async (year) => ({ year, sections: await listSections(year.id) })));
  const nextYear = years[0] ? years[0].bsYear + 1 : bsYearOf(bsMonthOf(today()));
  return (
    <Page>
      <PageHeader title="Classes" />
      <SettingsNav />
      <Section title="Classes" note="A class stays the same every year. Its order decides how lists are sorted.">
        <Card>
          <DataTable
            rows={classes}
            rowKey={(row) => row.id}
            empty="Add the first class."
            columns={[
              { head: 'Order', cell: (row) => row.position, numeric: true },
              { head: 'Class', cell: (row) => row.name },
            ]}
          />
        </Card>
        <div>
          <ActionDialog
            trigger="Add a class"
            title="Add a class"
            action={addClass}
            fields={[
              { name: 'name', label: 'Name', hint: 'Such as Class 5' },
              { name: 'position', label: 'Order', kind: 'number', value: (classes.at(-1)?.position ?? 0) + 1 },
            ]}
            submit="Add class"
          />
        </div>
      </Section>
      <Section title="School years" note="A year runs from 1 Baishakh to the end of Chaitra. Add sections to each year.">
        <Card>
          <DataTable
            rows={sections}
            rowKey={({ year }) => year.id}
            empty="Add the current year."
            columns={[
              { head: 'Year', cell: ({ year }) => year.bsYear },
              { head: 'Runs', cell: ({ year }) => `${formatDate(year.startsOn)} to ${formatDate(year.endsOn)}`, wide: true },
              { head: 'Sections', cell: ({ sections: rows }) => rows.map((row) => row.label).join(', ') || 'None' },
              {
                head: 'Change',
                actions: true,
                cell: ({ year }) => (
                  <ActionDialog
                    trigger="Add a section"
                    size="sm"
                    title={`Add a section to ${year.bsYear}`}
                    action={addSection}
                    fixed={{ yearId: year.id }}
                    fields={[
                      { name: 'classId', label: 'Class', kind: 'select', options: classes.map((row) => ({ value: row.id, label: row.name })) },
                      { name: 'name', label: 'Section', value: 'A' },
                    ]}
                    submit="Add section"
                  />
                ),
              },
            ]}
          />
        </Card>
        <div>
          <ActionDialog
            trigger={`Add ${nextYear}`}
            title={`Add the school year ${nextYear}?`}
            action={addYear}
            fixed={{ bsYear: nextYear }}
            submit="Add year"
          />
        </div>
      </Section>
    </Page>
  );
}
