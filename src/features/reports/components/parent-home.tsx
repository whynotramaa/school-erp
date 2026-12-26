import Link from 'next/link';
import { childAttendance } from '@/features/attendance/queries';
import { getOwnFamilies } from '@/features/fees/queries';
import { ownChildren } from '@/features/students/queries';
import type { Actor } from '@/shared/access/actor';
import { bsMonthOf, formatBs, formatMonth, monthStart, today } from '@/shared/calendar';
import { DayStrip } from '@/shared/charts/month-grid';
import { Facts } from '@/shared/layout/facts';
import { add, formatMoney } from '@/shared/money';
import { Button } from '@/shared/ui/button';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Empty } from '@/shared/ui/empty';
import { Stat } from '@/shared/ui/stat';

export async function ParentHome({ actor }: { actor: Actor }) {
  const date = today();
  const month = bsMonthOf(date);
  const [children, families] = await Promise.all([ownChildren(actor), getOwnFamilies(actor)]);
  const dues = new Map(families.flatMap((family) => family.children.map((child) => [child.id, child.due])));
  const cards = await Promise.all(children.map(async (child) => ({ ...child, days: await childAttendance(actor, child.id, monthStart(month), date) })));
  if (cards.length === 0) {
    return (
      <Card>
        <Empty title="No children are linked to this account">Ask the school office to check your email address.</Empty>
      </Card>
    );
  }
  const owed = add(...dues.values());
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2">
        <Stat label={owed > 0 ? 'You owe' : 'Fees'} icon="invoices" tone={owed > 0 ? 'honey' : 'mint'} value={owed > 0 ? formatMoney(owed) : 'All paid'} />
      </div>
      {cards.map(({ days, ...child }) => {
        const [latest] = days;
        const present = days.filter((day) => day.status === 'present').length;
        return (
          <Card key={child.id}>
            <CardHeader title={child.name} note={`${child.code}, ${child.label}`} />
            <Facts
              items={[
                ...(latest
                  ? [
                      {
                        label: latest.date === date ? 'Today' : 'Last school day',
                        value: `${latest.status === 'present' ? 'Present' : 'Absent'}${latest.date === date ? '' : `, ${formatBs(latest.date)}`}`,
                      },
                      {
                        label: formatMonth(month),
                        value: (
                          <span className="grid gap-2">
                            Present {present} of {days.length} days
                            <DayStrip days={days.toReversed()} />
                          </span>
                        ),
                      },
                    ]
                  : [{ label: 'Attendance', value: 'None this month' }]),
                ...(cards.length > 1 ? [{ label: 'Dues', value: formatMoney(dues.get(child.id) ?? 0) }] : []),
              ]}
            />
            <CardBody className="flex flex-wrap gap-2 border-t">
              <Button asChild size="sm" variant="secondary">
                <Link href={`/children/${child.id}`}>Attendance</Link>
              </Button>
              <Button asChild size="sm" variant="secondary">
                <Link href="/family/fees">Fees</Link>
              </Button>
              <Button asChild size="sm" variant="secondary">
                <Link href="/family/results">Report cards</Link>
              </Button>
            </CardBody>
          </Card>
        );
      })}
    </div>
  );
}
