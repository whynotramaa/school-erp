import type { dayOverview } from '@/features/attendance/queries';
import { SplitBar } from '@/shared/charts/split-bar';
import { TextLink } from '@/shared/layout/text-link';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';

export function AttendanceToday({ day }: { day: Awaited<ReturnType<typeof dayOverview>> }) {
  const sent = day.sections.flatMap((section) => section.session ?? []);
  const sum = (field: 'present' | 'absent') => sent.reduce((total, session) => total + session[field], 0);
  return (
    <Card>
      <CardHeader
        title="Attendance today"
        note={day.holiday ? `No school today. It is ${day.holiday}.` : `${sent.length} of ${day.sections.length} classes have sent it.`}
        action={<TextLink href="/attendance">Open</TextLink>}
      />
      {sent.length > 0 && (
        <CardBody>
          <SplitBar
            parts={[
              { label: 'Present', value: sum('present'), tone: 'sky' },
              { label: 'Absent', value: sum('absent'), tone: 'rose' },
            ]}
          />
        </CardBody>
      )}
    </Card>
  );
}
