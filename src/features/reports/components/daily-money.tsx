import { moneyByDay } from '@/features/reports/queries';
import type { Actor } from '@/shared/access/actor';
import { formatBs, formatMonth, monthEnd, monthStart, toBs, type BsMonth } from '@/shared/calendar';
import { Columns } from '@/shared/charts/columns';
import { DataTable } from '@/shared/layout/data-table';
import { formatAmount } from '@/shared/money';
import { Icon } from '@/shared/ui/icon';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';

const labelledDays = [1, 5, 10, 15, 20, 25, 30];

export async function DailyMoney({ actor, month }: { actor: Actor; month: BsMonth }) {
  const days = await moneyByDay(actor, monthStart(month), monthEnd(month));
  const active = days.filter((day) => day.collections !== 0 || day.expenses !== 0);
  return (
    <Card>
      <CardHeader title="Money in and out, by day" note="In ₹, without salaries and advances." />
      {active.length === 0 ? (
        <CardBody className="text-muted-foreground">Nothing came in or went out in {formatMonth(month)}.</CardBody>
      ) : (
        <>
          <CardBody>
            <Columns
              label={`Money collected and spent on each day of ${formatMonth(month)}. The table below has every amount.`}
              series={[
                { label: 'Collected', tone: 'mint' },
                { label: 'Expenses', tone: 'peach' },
              ]}
              points={days.map((day) => {
                const { day: number } = toBs(day.date);
                return {
                  key: day.date,
                  tick: labelledDays.includes(number) ? String(number) : '',
                  tip: `${formatBs(day.date)}: collected ${formatAmount(day.collections)}, spent ${formatAmount(day.expenses)}`,
                  values: [day.collections, day.expenses],
                };
              })}
              format={formatAmount}
            />
          </CardBody>
          <details className="border-t">
            <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-inset text-sm text-muted-foreground hover:bg-muted">
              Show every amount
              <Icon name="expand" size="sm" />
            </summary>
            <DataTable
              rows={active}
              rowKey={(day) => day.date}
              empty=""
              columns={[
                { head: 'Day', cell: (day) => formatBs(day.date) },
                { head: 'Collected', cell: (day) => formatAmount(day.collections), numeric: true },
                { head: 'Expenses', cell: (day) => formatAmount(day.expenses), numeric: true },
              ]}
            />
          </details>
        </>
      )}
    </Card>
  );
}
