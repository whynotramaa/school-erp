import type { Metadata } from 'next';
import { correctAttendance } from '@/features/attendance/actions';
import { MarkButton } from '@/features/attendance/components/mark-button';
import { getSession } from '@/features/attendance/queries';
import { EmailState } from '@/features/notifications/email-state';
import { windowEnd } from '@/features/notifications/rules';
import { orNotFound, pageId, requirePage } from '@/shared/access/session';
import { formatDate, formatInstant, formatTime, today } from '@/shared/calendar';
import { SplitBar } from '@/shared/charts/split-bar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import type { FieldSpec } from '@/shared/forms/fields';
import { DataTable, type Column } from '@/shared/layout/data-table';
import { Alert } from '@/shared/ui/alert';
import { Card, CardBody } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Attendance' };

type Session = Awaited<ReturnType<typeof getSession>>;
type Student = Session['students'][number];

const reasonField: FieldSpec = { name: 'reason', label: 'Reason', kind: 'longText' };
const lateField: FieldSpec = { name: 'sendLate', label: 'Send the absence email now, though the day has passed', kind: 'checkbox', wide: true };

const order = (student: Student) => (student.status === 'present' ? 1 : 0);

function correctionText(session: Session, status: 'present' | 'absent'): string {
  const ends = windowEnd(session.syncedAt);
  const inWindow = new Date() < ends;
  if (status === 'present') {
    return inWindow ? 'The absence email has not gone out. It will be cancelled.' : 'If the absence email was sent, the parents get a short correction.';
  }
  if (session.date !== today()) return 'The day has passed. No email goes out unless you choose it here or on the Emails page.';
  return inWindow ? `The parents get an absence email at ${formatTime(ends)}.` : 'The parents get an absence email now.';
}

function Correction({ session, student, status }: { session: Session; student: Student; status: 'present' | 'absent' }) {
  const late = status === 'absent' && session.date !== today();
  return (
    <ActionDialog
      trigger={<MarkButton mark={status} on={false} aria-label={`Mark ${student.name} ${status}`} />}
      title={`Mark ${student.name} ${status}?`}
      description={correctionText(session, status)}
      action={correctAttendance}
      fixed={{ sessionId: session.id, studentId: student.id, status }}
      fields={late ? [reasonField, lateField] : [reasonField]}
      submit={status === 'present' ? 'Mark present' : 'Mark absent'}
    />
  );
}

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePage('attendance.take');
  const session = await orNotFound(getSession(actor, pageId((await params).id)));
  const count = (status: Student['status']) => session.students.filter((student) => student.status === status).length;
  const unlisted = count(null);
  const isAdmin = actor.role === 'admin';
  const adminColumns: Column<Student>[] = [
    {
      head: 'Email',
      wide: true,
      cell: (student) => (
        <span className="flex flex-wrap gap-1">
          {student.emails.map((email) => (
            <EmailState key={email.id} state={email.state} />
          ))}
        </span>
      ),
    },
  ];
  return (
    <Page>
      <PageHeader
        back={actor.role === 'admin' ? { href: '/attendance', label: 'Attendance' } : { href: '/', label: 'Home' }}
        title={session.label}
        note={`${formatDate(session.date)}. Submitted by ${session.teacher}, ${formatInstant(session.syncedAt)}.`}
      />
      <div className="grid gap-4">
        {unlisted > 0 && isAdmin && (
          <Alert variant="waiting" title={`${unlisted} students were not on the teacher’s list`}>
            They joined after the phone last loaded the class. Mark each one below.
          </Alert>
        )}
        <Card>
          <CardBody>
            <SplitBar
              parts={[
                { label: 'Present', value: count('present'), tone: 'sky' },
                { label: 'Absent', value: count('absent'), tone: 'rose' },
              ]}
            />
          </CardBody>
        </Card>
        <Card>
          <DataTable
            rows={isAdmin ? session.students.toSorted((first, second) => order(first) - order(second)) : session.students}
            rowKey={(student) => student.id}
            empty="No students."
            columns={[
              { head: 'Roll', cell: (student) => student.rollNumber, numeric: true },
              { head: 'Student', cell: (student) => student.name },
              {
                head: 'Attendance',
                cell: (student) => {
                  if (isAdmin) {
                    return (
                      <span className="flex gap-2">
                        {(['present', 'absent'] as const).map((status) =>
                          student.status === status ? (
                            <MarkButton key={status} mark={status} on aria-label={`${student.name} is ${status}`} />
                          ) : (
                            <Correction key={status} session={session} student={student} status={status} />
                          ),
                        )}
                      </span>
                    );
                  }
                  if (student.status === 'absent') return <span className="font-medium text-destructive">Absent</span>;
                  return student.status === 'present' ? 'Present' : 'Not marked';
                },
              },
              ...(isAdmin ? adminColumns : []),
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
