import Link from 'next/link';
import type { Actor } from '@/shared/access/actor';
import { bsMonthOf, formatMonth, today } from '@/shared/calendar';
import { TextLink } from '@/shared/layout/text-link';
import { Button } from '@/shared/ui/button';
import { Section } from '@/shared/ui/page';
import { DailyMoney } from './daily-money';
import { DayMoney } from './day-money';

export function AccountantHome({ actor }: { actor: Actor }) {
  const date = today();
  const month = bsMonthOf(date);
  return (
    <>
      <div className="flex flex-wrap gap-2 pb-8">
        <Button asChild size="lg" variant="accent">
          <Link href="/fees/collect">Collect fees</Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/expenses?record=yes">Record an expense</Link>
        </Button>
      </div>
      <Section title="Today">
        <DayMoney actor={actor} date={date} />
      </Section>
      <Section title={formatMonth(month)} action={<TextLink href="/reports">Open Reports</TextLink>}>
        <DailyMoney actor={actor} month={month} />
      </Section>
    </>
  );
}
