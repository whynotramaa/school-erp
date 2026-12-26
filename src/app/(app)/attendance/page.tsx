import type { Metadata } from 'next';
import Link from 'next/link';
import { absentWithoutEmail, dayOverview } from '@/features/attendance/queries';
import { daysBack } from '@/features/attendance/rules';
import { listReviews } from '@/features/sync/service';
import { requirePage } from '@/shared/access/session';
import { addDays, bsText, formatDate, formatInstant, parseBsDate, today, weekdayName, weekdayOf } from '@/shared/calendar';
import { HeadCount } from '@/shared/charts/head-count';
import { DataTable } from '@/shared/layout/data-table';
import { Filters } from '@/shared/layout/filters';
import { readQuery, type SearchParams } from '@/shared/layout/query';
import { TextLink } from '@/shared/layout/text-link';
import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Attendance' };

export default async function AttendancePage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('attendance.correct');
  const query = await readQuery(searchParams);
  const date = parseBsDate(query('date')) ?? today();
  const [day, missing, reviews] = await Promise.all([dayOverview(actor, date), absentWithoutEmail(actor, date), listReviews(actor)]);
  const onlyMissing = query('show') === 'missing';
  const missingSections = day.sections.filter((section) => !section.session);
  const submittedSections = day.sections.filter((section) => section.session);
  const canTake = date <= today() && date > addDays(today(), -daysBack);
  const waiting = reviews.filter((review) => review.kind === 'attendance').length;
  return (
    <Page>
      <PageHeader
        title="Attendance"
        note={`${weekdayName(weekdayOf(date))}, ${formatDate(date)}`}
        actions={
          <Button asChild variant="accent">
            <Link href="/attendance/take">Take attendance</Link>
          </Button>
        }
      />
      <div className="grid gap-4">
        <Filters path="/attendance" dayStep fields={[
            { name: 'date', label: 'Day, B.S.', kind: 'date', value: bsText(date) },
            {
              name: 'show',
              label: 'Show',
              kind: 'select',
              blank: 'All classes',
              options: [{ value: 'missing', label: 'Not submitted' }],
              value: onlyMissing ? 'missing' : '',
            },
          ]} />
        {waiting > 0 && (
          <Alert variant="waiting" title={`${waiting} submissions need your review`}>
            Two people submitted the same class and day. <TextLink href="/reviews">Compare them</TextLink>.
          </Alert>
        )}
        {day.holiday ? (
          <Alert title={`No attendance on this day. It is ${day.holiday}.`} />
        ) : (
          <Card>
            <CardHeader title={`${submittedSections.length} of ${day.sections.length} classes submitted`} />
            <DataTable
              rows={onlyMissing ? missingSections : [...missingSections, ...submittedSections]}
              rowKey={(section) => section.id}
              empty={day.sections.length > 0 ? 'Every class has submitted.' : <TextLink href="/settings/classes">Add classes and sections in Settings.</TextLink>}
              columns={[
                {
                  head: 'Class',
                  cell: (section) =>
                    section.session ? (
                      <>
                        <TextLink href={`/attendance/${section.session.id}`}>{section.label}</TextLink>
                        <HeadCount present={section.session.present} absent={section.session.absent} />
                      </>
                    ) : (
                      canTake ? (
                        <a href={`/attendance/take#${section.id}/${date}`} className="font-medium underline decoration-border underline-offset-4 hover:decoration-current">
                          {section.label}
                        </a>
                      ) : (
                        section.label
                      )
                    ),
                },
                { head: 'Present', cell: (section) => section.session?.present, numeric: true, wide: true },
                { head: 'Absent', cell: (section) => section.session?.absent, numeric: true },
                { head: 'Status', cell: (section) => (section.session ? 'Submitted' : <Badge variant="waiting">Not submitted</Badge>) },
                { head: 'By', cell: (section) => section.session?.teacher, wide: true },
                { head: 'Received', cell: (section) => section.session && formatInstant(section.session.syncedAt), wide: true },
              ]}
            />
          </Card>
        )}
        {missing.length > 0 && (
          <Card>
            <CardHeader title="Absent, but no parent email" note="Phone these homes, or add an email to the family." />
            <DataTable
              rows={missing}
              rowKey={(student) => student.studentId}
              empty=""
              columns={[
                { head: 'Student', cell: (student) => <TextLink href={`/families/${student.familyId}`}>{student.name}</TextLink> },
                { head: 'ID', cell: (student) => student.code },
                { head: 'Phone', cell: (student) => student.phone || 'None' },
              ]}
            />
          </Card>
        )}
      </div>
    </Page>
  );
}
