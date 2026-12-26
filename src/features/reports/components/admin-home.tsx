import { absentWithoutEmail, dayOverview } from '@/features/attendance/queries';
import { listSuggestions } from '@/features/families/queries';
import { emailSummary } from '@/features/notifications/queries';
import { dailyLimit, dailyWarning } from '@/features/notifications/rules';
import { getSettings } from '@/features/school/queries';
import { listReviews } from '@/features/sync/service';
import type { Actor } from '@/shared/access/actor';
import { bsMonthOf, formatMonth, today } from '@/shared/calendar';
import { TextLink } from '@/shared/layout/text-link';
import { Alert } from '@/shared/ui/alert';
import { Section } from '@/shared/ui/page';
import { AttendanceToday } from './attendance-today';
import { DailyMoney } from './daily-money';
import { DayMoney } from './day-money';
import { WaitingList } from './waiting-list';

export async function AdminHome({ actor }: { actor: Actor }) {
  const date = today();
  const month = bsMonthOf(date);
  const [reviews, emails, matches, overview, unreachable, { feeTableApprovedAt }] = await Promise.all([
    listReviews(actor),
    emailSummary(actor),
    listSuggestions(actor),
    dayOverview(actor, date),
    absentWithoutEmail(actor, date),
    getSettings(),
  ]);
  const missing = overview.holiday ? 0 : overview.sections.filter((section) => !section.session).length;
  return (
    <>
      <div className="grid gap-4 pb-8">
        {emails.today >= dailyWarning && (
          <Alert variant="waiting" title={`${emails.today} emails today, close to the limit of ${dailyLimit}`}>
            <TextLink href="/emails">See the emails</TextLink>
          </Alert>
        )}
        {!feeTableApprovedAt && (
          <Alert variant="waiting" title="The Principal has not approved the fee table">
            Invoices cannot be issued yet. <TextLink href="/fees/rates">Open the fee table</TextLink>
          </Alert>
        )}
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <WaitingList
            title="Waiting for you"
            empty="Nothing needs a decision."
            items={[
              { count: reviews.length, label: 'Entries from devices to review', href: '/reviews' },
              { count: emails.undecided, label: 'Emails to send or close', href: '/emails' },
              { count: matches.length, label: 'Sibling matches to decide', href: '/families' },
              { count: unreachable.length, label: 'Absent today with no parent email', href: '/attendance' },
              { count: missing, label: 'Classes without attendance today', href: '/attendance?show=missing' },
            ]}
          />
          <AttendanceToday day={overview} />
        </div>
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
