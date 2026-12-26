import Link from 'next/link';
import { recentSessions } from '@/features/attendance/queries';
import { SheetStatus } from '@/features/exams/components/sheet-status';
import { myMarkSheets } from '@/features/exams/queries';
import type { Actor } from '@/shared/access/actor';
import { formatBs } from '@/shared/calendar';
import { HeadCount } from '@/shared/charts/head-count';
import { DataTable } from '@/shared/layout/data-table';
import { TextLink } from '@/shared/layout/text-link';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';

export async function TeacherHome({ actor }: { actor: Actor }) {
  const [sessions, sheets] = await Promise.all([recentSessions(actor), myMarkSheets(actor)]);
  const open = sheets.filter((sheet) => sheet.status !== 'submitted');
  return (
    <div className="grid gap-4">
      <div>
        <Button asChild size="lg" variant="accent">
          <Link href="/attendance/take">Take attendance</Link>
        </Button>
      </div>
      {open.length > 0 && (
        <Card>
          <CardHeader title="Marks to enter" />
          <DataTable
            rows={open}
            rowKey={(sheet) => `${sheet.examSubjectId}${sheet.sectionId}`}
            empty=""
            columns={[
              {
                head: 'Mark sheet',
                cell: (sheet) => (
                  <TextLink href={`/marks/${sheet.examSubjectId}/${sheet.sectionId}`}>
                    {sheet.subjectName}, {sheet.label}
                  </TextLink>
                ),
              },
              { head: 'Term', cell: (sheet) => sheet.termName, wide: true },
              { head: 'Status', cell: (sheet) => <SheetStatus status={sheet.status} />, numeric: true },
            ]}
          />
        </Card>
      )}
      <Card>
        <CardHeader title="Attendance you can look back at" note="Only the Admin can correct a submitted day." />
        <DataTable
          rows={sessions}
          rowKey={(session) => session.id}
          empty="Nothing submitted yet."
          columns={[
            { head: 'Day', cell: (session) => <TextLink href={`/attendance/${session.id}`} className="whitespace-nowrap">{formatBs(session.date)}</TextLink> },
            { head: 'Class', cell: (session) => (
              <>
                {session.label}
                <HeadCount present={session.total - session.absent} absent={session.absent} />
              </>
            ),
          },
            { head: 'Absent', cell: (session) => `${session.absent} of ${session.total}`, numeric: true },
          ]}
        />
      </Card>
    </div>
  );
}
