import type { Metadata } from 'next';
import { paymentModeNames } from '@/features/fees/receipt';
import { DayMoney } from '@/features/reports/components/day-money';
import { MoneyFlow } from '@/features/reports/components/money-flow';
import { MonthMoney } from '@/features/reports/components/month-money';
import { collectionsByMode, profitAndLoss } from '@/features/reports/queries';
import type { Actor } from '@/shared/access/actor';
import { requirePage } from '@/shared/access/session';
import { bsText, formatDate, formatMonth, monthEnd, monthStart, parseBsDate, today, type BsMonth } from '@/shared/calendar';
import { SplitBar } from '@/shared/charts/split-bar';
import { Filters } from '@/shared/layout/filters';
import { monthFrom, readQuery, recentMonths, type SearchParams } from '@/shared/layout/query';
import { formatAmount } from '@/shared/money';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader, Section } from '@/shared/ui/page';
import type { Tone } from '@/shared/ui/tone';

export const metadata: Metadata = { title: 'Reports' };

const modeTones: readonly [string, Tone][] = [
  ['nmb_qr', 'sky'],
  ['cash', 'honey'],
  ['esewa', 'mint'],
  ['khalti', 'lilac'],
];

async function ProfitAndLoss({ actor, month }: { actor: Actor; month: BsMonth }) {
  const result = await profitAndLoss(actor, month);
  return (
    <MoneyFlow
      title={`${result.profit < 0 ? 'Loss' : 'Profit'} on fees billed${result.salariesApproved ? '' : ', before salaries'}`}
      meaning={`${result.salariesApproved ? '' : 'Payroll is not approved yet, so salaries are missing. '}This counts fees billed, after waivers, even if they are not paid yet.`}
      result={result.profit}
      lines={[
        ...result.billed.map((row) => ({ label: `${row.head} fees`, icon: 'fees' as const, amount: row.charged - row.waived })),
        ...result.byCategory.map((row) => ({ label: row.category, icon: 'expenses' as const, amount: -row.amount })),
        { label: 'Salaries, approved', icon: 'staff', amount: -result.salaries },
      ]}
    />
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('reports.daily');
  const query = await readQuery(searchParams);
  const month = monthFrom(query('month'));
  const date = parseBsDate(query('date')) ?? today();
  const collectedBy = await collectionsByMode(actor, monthStart(month), monthEnd(month));
  return (
    <Page>
      <PageHeader title="Reports" note="A reversed payment is taken off on the day it was reversed." />
      <div className="pb-4">
        <Filters
          path="/reports"
          keep={{ date: bsText(date) }}
          fields={[
            { name: 'month', label: 'Month', kind: 'select', value: month, options: recentMonths() },
          ]}
        />
      </div>
      <Section title={formatMonth(month)}>
        <MonthMoney actor={actor} month={month}>
          <Card>
            <CardHeader title="Collected in ₹, by how it was paid" />
            <CardBody>
              {modeTones.some(([mode]) => collectedBy(mode) !== 0) ? (
                <SplitBar
                  parts={modeTones.map(([mode, tone]) => {
                    const amount = collectedBy(mode);
                    return { label: paymentModeNames[mode] ?? mode, tone, value: amount, shown: formatAmount(amount) };
                  })}
                />
              ) : (
                'Nothing collected this month.'
              )}
            </CardBody>
          </Card>
        </MonthMoney>
        {actor.role === 'admin' && <ProfitAndLoss actor={actor} month={month} />}
      </Section>
      <Section title={formatDate(date)}>
        <Filters path="/reports" dayStep keep={{ month: query('month') }} fields={[{ name: 'date', label: 'Day, B.S.', kind: 'date', value: bsText(date) }]} />
        <DayMoney dues={false} actor={actor} date={date} />
      </Section>
    </Page>
  );
}
