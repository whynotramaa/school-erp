import type { Metadata } from 'next';
import { modeField } from '@/features/fees/fields';
import { createRun, giveAdvance } from '@/features/payroll/actions';
import { listAdvances, listRuns } from '@/features/payroll/service';
import { listStaff } from '@/features/staff/queries';
import { requirePage } from '@/shared/access/session';
import { bsMonthOf, bsText, formatBs, formatMonth, shiftMonth, today } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { recentMonths } from '@/shared/layout/query';
import { TextLink } from '@/shared/layout/text-link';
import { formatAmount } from '@/shared/money';
import { Badge } from '@/shared/ui/badge';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Payroll' };

function RunStatus({ status, paidOn }: { status: 'draft' | 'approved'; paidOn: string | null }) {
  if (status === 'draft') return <Badge variant="draft">Draft</Badge>;
  return paidOn ? <Badge variant="done">Paid</Badge> : <Badge variant="waiting">Approved, not paid</Badge>;
}

export default async function PayrollPage() {
  const actor = await requirePage('payroll.manage');
  const [runs, advances, people] = await Promise.all([listRuns(actor), listAdvances(actor), listStaff(actor)]);
  const started = new Set(runs.map((run) => run.month));
  const months = recentMonths(0, 6).filter((month) => !started.has(month.value));
  const lastMonth = shiftMonth(bsMonthOf(today()), -1);
  return (
    <Page>
      <PageHeader
        title="Payroll"
        note="The school pays by bank or cash itself. This app works out the amounts and keeps the record."
        actions={
          months.length > 0 && (
            <ActionDialog
              trigger="Start a month"
              variant="accent"
              title="Start a payroll"
              description="Days without a check-in are added as absent, for you to decide."
              action={createRun}
              fields={[
                {
                  name: 'month',
                  label: 'Month',
                  kind: 'select',
                  value: months.find((month) => month.value === lastMonth)?.value ?? months[0]?.value ?? '',
                  options: months,
                  wide: true,
                },
              ]}
              submit="Start payroll"
            />
          )
        }
      />
      <div className="grid gap-4">
        <Card>
          <CardHeader title="Months" />
          <DataTable
            rows={runs}
            rowKey={(run) => run.id}
            empty="Start the first month."
            columns={[
              { head: 'Month', cell: (run) => <TextLink href={`/payroll/${run.id}`}>{formatMonth(run.month)}</TextLink> },
              { head: 'Status', cell: (run) => <RunStatus status={run.status} paidOn={run.paidOn} /> },
              { head: 'Net pay, ₹', cell: (run) => formatAmount(run.net), numeric: true },
            ]}
          />
        </Card>
        <Card>
          <CardHeader
            title="Salary advances"
            action={
              <ActionDialog
                trigger="Give an advance"
                size="sm"
                title="Give an advance"
                description="Recover it from a later payroll, in one part or several."
                action={giveAdvance}
                fields={[
                  {
                    name: 'staffId',
                    label: 'Staff member',
                    kind: 'select',
                    blank: 'Choose a person',
                    options: people.filter((person) => !person.endedOn).map((person) => ({ value: person.id, label: `${person.name} (${person.code})` })),
                  },
                  { name: 'amount', label: 'Amount, ₹', kind: 'money' },
                  { name: 'paidOn', label: 'Date, B.S.', kind: 'date', value: bsText(today()) },
                  modeField,
                  { name: 'note', optional: true, label: 'Note', wide: true },
                ]}
                submit="Record advance"
              />
            }
          />
          <DataTable
            rows={advances}
            rowKey={(advance) => advance.id}
            empty="No advances."
            columns={[
              { head: 'Name', cell: (advance) => advance.name },
              { head: 'Date', cell: (advance) => formatBs(advance.paidOn), wide: true },
              { head: 'Note', cell: (advance) => advance.note, wide: true },
              { head: 'Given, ₹', cell: (advance) => formatAmount(advance.amount), numeric: true },
              { head: 'Still owed, ₹', cell: (advance) => formatAmount(advance.remaining), numeric: true },
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
