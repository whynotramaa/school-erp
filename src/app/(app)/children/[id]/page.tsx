import type { Metadata } from 'next';
import { childAttendance } from '@/features/attendance/queries';
import { studentCard } from '@/features/students/cards';
import { ownChildren } from '@/features/students/queries';
import { orNotFound, pageId, requirePage } from '@/shared/access/session';
import { formatMonth, monthEnd, monthStart } from '@/shared/calendar';
import { MonthGrid } from '@/shared/charts/month-grid';
import { IdCard } from '@/shared/id-card/id-card';
import { Filters } from '@/shared/layout/filters';
import { monthFrom, readQuery, recentMonths, type SearchParams } from '@/shared/layout/query';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Attendance' };

export default async function ChildPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const actor = await requirePage('children.view');
  const id = pageId((await params).id);
  const month = monthFrom((await readQuery(searchParams))('month'));
  const days = await orNotFound(childAttendance(actor, id, monthStart(month), monthEnd(month)));
  const child = (await ownChildren(actor)).find((own) => own.id === id);
  const card = await studentCard(actor, id);
  const present = days.filter((day) => day.status === 'present').length;
  return (
    <Page>
      <PageHeader back={{ href: '/', label: 'Home' }} title={child?.name ?? 'Attendance'} {...(child ? { note: `${child.code}, ${child.label}` } : {})} />
      <div className="grid gap-4">
        <Filters path={`/children/${id}`} fields={[{ name: 'month', label: 'Month', kind: 'select', value: month, options: recentMonths() }]} />
        <Card>
          <CardHeader title={formatMonth(month)} note={days.length > 0 ? `Present ${present} of ${days.length} days` : 'No attendance was taken this month.'} />
          <CardBody>
            <MonthGrid month={month} days={days} />
          </CardBody>
        </Card>
        {card && (
          <section className="grid gap-3">
            <h2 className="text-lg font-medium">ID card</h2>
            <IdCard card={card} />
          </section>
        )}
      </div>
    </Page>
  );
}
