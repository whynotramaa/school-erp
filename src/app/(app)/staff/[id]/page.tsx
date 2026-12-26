import type { Metadata } from 'next';
import { listSubjects } from '@/features/exams/queries';
import { getSettings, listSections, yearOn } from '@/features/school/queries';
import { assignTeacher, removeAssignment, setStaffDay, updateStaff } from '@/features/staff/actions';
import { IssueCard } from '@/features/staff/components/issue-card';
import { DecideDays } from '@/features/staff/components/decide-days';
import { dayFields, dayPartNames, payDecisionNames, staffFields } from '@/features/staff/fields';
import { getStaff, staffMonth } from '@/features/staff/queries';
import { orNotFound, pageId, requirePage } from '@/shared/access/session';
import { bsText, formatBs, formatDate, formatMonth, formatTime, today } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { Facts } from '@/shared/layout/facts';
import { Filters } from '@/shared/layout/filters';
import { monthFrom, readQuery, recentMonths, type SearchParams } from '@/shared/layout/query';
import { formatMoney } from '@/shared/money';
import { Badge } from '@/shared/ui/badge';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader, Section } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Staff member' };

export default async function StaffMemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const actor = await requirePage('staff.manage');
  const person = await orNotFound(getStaff(actor, pageId((await params).id)));
  const month = monthFrom((await readQuery(searchParams))('month'));
  const [days, { schoolName }, year, subjects] = await Promise.all([staffMonth(actor, person.id, month), getSettings(), yearOn(today()), listSubjects()]);
  const sections = year ? await listSections(year.id) : [];
  const fixed = { staffId: person.id };
  return (
    <Page>
      <PageHeader
        back={{ href: '/staff', label: 'Staff' }}
        title={person.name}
        note={`${person.code}, ${person.position}`}
        actions={
          <>
            <ActionDialog
              trigger="Edit"
              title="Edit details"
              action={updateStaff}
              fixed={fixed}
              fields={[
                ...staffFields(person),
                { name: 'endedOn', optional: true, label: 'Last day, B.S.', kind: 'date', value: person.endedOn ? bsText(person.endedOn) : '', hint: 'Leave empty while they work here' },
              ]}
              submit="Save details"
            />
            <IssueCard staffId={person.id} code={person.code} schoolName={schoolName} hasCard={person.cardTokenHash !== null} />
          </>
        }
      />
      <Card className="mb-8 max-w-[640px]">
        <Facts
          items={[
            { label: 'Phone', value: person.phone || 'None' },
            { label: 'Monthly salary', value: formatMoney(person.monthlySalary) },
            { label: 'First day', value: formatDate(person.startedOn) },
            ...(person.endedOn ? [{ label: 'Last day', value: formatDate(person.endedOn) }] : []),
            { label: 'Teacher account', value: person.userId ? `Sign-in name ${person.code}` : 'None' },
          ]}
        />
      </Card>
      {person.userId && (
        <Section title="Classes and subjects" note="A teacher only sees the classes listed here. Leave the subject empty for a class teacher who takes attendance.">
          <Card>
            <CardHeader
              title="Assigned to"
              action={
                <ActionDialog
                  trigger="Assign a class"
                  size="sm"
                  title={`Assign a class to ${person.name}`}
                  action={assignTeacher}
                  fixed={fixed}
                  fields={[
                    { name: 'sectionId', label: 'Class', kind: 'select', blank: 'Choose a class', options: sections.map((section) => ({ value: section.id, label: section.label })) },
                    {
                      name: 'subjectId',
                      label: 'Subject',
                      kind: 'select',
                      blank: 'Attendance only',
                      options: subjects.map((subject) => ({ value: subject.id, label: subject.name })),
                    },
                  ]}
                  submit="Assign"
                />
              }
            />
            <DataTable
              rows={person.assignments}
              rowKey={(assignment) => assignment.id}
              empty="No classes yet, so this teacher sees nothing."
              columns={[
                { head: 'Class', cell: (assignment) => assignment.label },
                { head: 'Subject', cell: (assignment) => assignment.subjectName ?? 'Attendance only' },
                { head: 'Year', cell: (assignment) => assignment.bsYear, wide: true },
                {
                  head: 'Change',
                  actions: true,
                  cell: (assignment) => (
                    <ActionDialog
                      trigger="Remove"
                      size="sm"
                      title={`Remove ${assignment.label} from ${person.name}?`}
                      description="They lose access to this class at once. Their past entries stay."
                      action={removeAssignment}
                      fixed={{ assignmentId: assignment.id }}
                      submit="Remove class"
                      destructive
                    />
                  ),
                },
              ]}
            />
          </Card>
        </Section>
      )}
      <Section title="Attendance">
        <Filters path={`/staff/${person.id}`} fields={[{ name: 'month', label: 'Month', kind: 'select', value: month, options: recentMonths() }]} />
        <Card>
          <CardHeader
            title={formatMonth(month)}
            action={
              <div className="flex flex-wrap gap-2">
                <DecideDays staffId={person.id} month={month} count={days.filter((day) => day.payDecision === 'undecided').length} />
                <ActionDialog trigger="Set a day" size="sm" title="Set a day" action={setStaffDay} fixed={fixed} fields={dayFields(today())} submit="Save day" />
              </div>
            }
          />
          <DataTable
            rows={days}
            rowKey={(day) => day.id}
            empty="No days recorded this month."
            columns={[
              { head: 'Date', cell: (day) => formatBs(day.date) },
              { head: 'Day', cell: (day) => dayPartNames[day.dayPart] },
              { head: 'Arrived', cell: (day) => day.arrivedAt && formatTime(day.arrivedAt), wide: true },
              { head: 'Left', cell: (day) => day.departedAt && formatTime(day.departedAt), wide: true },
              { head: 'Pay', cell: (day) => (day.payDecision === 'undecided' ? <Badge variant="missing">Not decided</Badge> : payDecisionNames[day.payDecision]) },
              { head: 'Note', cell: (day) => day.note, wide: true },
              {
                head: 'Change',
                actions: true,
                cell: (day) => (
                  <ActionDialog trigger="Edit" size="sm" title={formatDate(day.date)} action={setStaffDay} fixed={fixed} fields={dayFields(day.date, day)} submit="Save day" />
                ),
              },
            ]}
          />
        </Card>
      </Section>
    </Page>
  );
}
