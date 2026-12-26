import type { Metadata } from 'next';
import { approveRun, markPaid, refreshRun, setItem } from '@/features/payroll/actions';
import { getRun } from '@/features/payroll/service';
import { setStaffDay } from '@/features/staff/actions';
import { DecideDays } from '@/features/staff/components/decide-days';
import { dayFields, dayPartNames } from '@/features/staff/fields';
import { orNotFound, pageId, requirePage } from '@/shared/access/session';
import { bsText, formatDate, formatMonth, monthEnd, today } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable, type Column } from '@/shared/layout/data-table';
import { add, formatAmount, formatMoney, toRupeeText } from '@/shared/money';
import { Alert } from '@/shared/ui/alert';
import { Card, CardHeader } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Payroll month' };

type Run = Awaited<ReturnType<typeof getRun>>;
type Item = Run['items'][number];

function statusText({ status, paidOn }: Run): string {
  if (paidOn) return `Paid on ${formatDate(paidOn)}.`;
  return status === 'approved' ? 'Approved and locked. Not marked paid yet.' : 'Draft. Nothing is final until you approve it.';
}

function RunActions({ run }: { run: Run }) {
  const fixed = { runId: run.id };
  if (run.status === 'approved') {
    return (
      !run.paidOn && (
        <ActionDialog
          trigger="Mark as paid"
          variant="accent"
          title="Mark this payroll as paid?"
          description="Do this after the money has been sent. The date decides which month’s cash flow it counts in."
          action={markPaid}
          fixed={fixed}
          fields={[{ name: 'paidOn', label: 'Paid on, B.S.', kind: 'date', value: bsText(today()), wide: true }]}
          submit="Mark as paid"
        />
      )
    );
  }
  return (
    <>
      <ActionDialog
        trigger="Work it out again"
        title="Work out this payroll again?"
        description="This picks up new check-ins, salary changes and new staff. Your deductions stay."
        action={refreshRun}
        fixed={fixed}
        submit="Work it out"
      />
      {today() > monthEnd(run.billingMonth) && run.undecided.length === 0 && (
        <ActionDialog
          trigger="Approve"
          variant="accent"
          title={`Approve ${formatMonth(run.billingMonth)}?`}
          description="The amounts lock, and staff attendance for the month can no longer change."
          action={approveRun}
          fixed={fixed}
          submit="Approve payroll"
        />
      )}
    </>
  );
}

const deductions = (run: Run): Column<Item> => ({
  head: 'Change',
  actions: true,
  cell: (item) => (
    <ActionDialog
      trigger="Deductions"
      size="sm"
      title={`Deductions for ${item.name}`}
      description={`Advances still owed: ${formatMoney(item.advanceOwed)}. Paid leave used this year: ${item.leaveUsed} of ${run.paidLeaveDays} days.`}
      action={setItem}
      fixed={{ runId: run.id, staffId: item.staffId }}
      fields={[
        { name: 'advanceRecovery', label: 'Recover from advances, ₹', kind: 'money', value: toRupeeText(item.advanceRecovery) },
        { name: 'otherDeduction', label: 'Other deduction, ₹', kind: 'money', value: toRupeeText(item.otherDeduction) },
        { name: 'otherNote', label: 'What the other deduction is for', value: item.otherNote, wide: true },
      ]}
      submit="Save deductions"
    />
  ),
});

const peopleShown = 6;

const decideOne = (day: Run['undecided'][number]) => (
  <ActionDialog
    trigger="Decide"
    size="sm"
    title={`${day.name}, ${formatDate(day.date)}`}
    action={setStaffDay}
    fixed={{ staffId: day.staffId }}
    fields={dayFields(day.date).map((field) => (field.name === 'dayPart' ? { ...field, value: day.dayPart } : field))}
    submit="Save day"
  />
);

function Person({ days, month }: { days: Run['undecided']; month: Run['billingMonth'] }) {
  const [first] = days;
  if (!first) return null;
  return (
    <li className="relative px-inset py-3">
      <details>
        <summary className="flex min-h-8 cursor-pointer flex-wrap items-center gap-x-2 pr-[128px]">
          <span className="font-medium">{first.name}</span>
          <span className="flex items-center gap-1 text-sm text-muted-foreground">
            {days.length === 1 ? formatDate(first.date) : `${days.length} days`}
            <Icon name="expand" size="sm" />
          </span>
        </summary>
        <ul className="mt-2 divide-y">
          {days.map((day) => (
            <li key={day.date} className="flex min-h-12 items-center gap-4">
              <span className="flex-1">{formatDate(day.date)}</span>
              <span className="text-muted-foreground max-md:hidden">{dayPartNames[day.dayPart]}</span>
              {decideOne(day)}
            </li>
          ))}
        </ul>
      </details>
      <div className="absolute top-3 right-inset">
        {days.length === 1 ? decideOne(first) : <DecideDays staffId={first.staffId} month={month} count={days.length} who={first.name} />}
      </div>
    </li>
  );
}

function UndecidedDays({ run }: { run: Run }) {
  const people = [...Map.groupBy(run.undecided, (day) => day.staffId)];
  const row = ([staffId, days]: (typeof people)[number]) => <Person key={staffId} days={days} month={run.billingMonth} />;
  return (
    <>
      <ul className="divide-y">{people.slice(0, peopleShown).map(row)}</ul>
      {people.length > peopleShown && (
        <details className="border-t">
          <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-inset text-sm text-muted-foreground hover:bg-muted">
            {people.length - peopleShown} more people
            <Icon name="expand" size="sm" />
          </summary>
          <ul className="divide-y border-t">{people.slice(peopleShown).map(row)}</ul>
        </details>
      )}
    </>
  );
}

const paySteps = (item: Item): string =>
  [
    item.netPay !== item.salary && `${formatAmount(item.salary)} salary`,
    item.absenceDeduction > 0 && `− ${formatAmount(item.absenceDeduction)} for ${item.unpaidHalfDays / 2} unpaid days`,
    item.advanceRecovery > 0 && `− ${formatAmount(item.advanceRecovery)} advance`,
    item.otherDeduction > 0 && `− ${formatAmount(item.otherDeduction)} other`,
  ]
    .filter(Boolean)
    .join(' ');

export default async function PayrollRunPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePage('payroll.manage');
  const run = await orNotFound(getRun(actor, pageId((await params).id)));
  const isDraft = run.status === 'draft';
  return (
    <Page>
      <PageHeader back={{ href: '/payroll', label: 'Payroll' }} title={`Payroll, ${formatMonth(run.billingMonth)}`} note={statusText(run)} actions={<RunActions run={run} />} />
      <div className="grid gap-4">
        {isDraft && today() <= monthEnd(run.billingMonth) && <Alert title="This month has not ended">You can approve it from the first day of the next month.</Alert>}
        {isDraft && run.undecided.length > 0 && (
          <Card>
            <CardHeader title={`${run.undecided.length} days to decide`} note="Say if each absent or half day is paid leave or unpaid." action={<DecideDays month={run.billingMonth} count={run.undecided.length} />} />
            <UndecidedDays run={run} />
          </Card>
        )}
        <Card>
          <DataTable
            rows={run.items}
            rowKey={(item) => item.id}
            empty="No staff worked in this month."
            columns={[
              {
                head: 'Name',
                cell: (item) => (
                  <>
                    <span className="block">{item.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {item.code}, {item.position}
                    </span>
                    <span className="block text-sm text-muted-foreground md:hidden">{paySteps(item)}</span>
                  </>
                ),
                total: 'Total',
              },
              { head: 'Salary', cell: (item) => formatAmount(item.salary), numeric: true, wide: true },
              { head: 'Unpaid days', cell: (item) => item.unpaidHalfDays / 2, numeric: true, wide: true },
              { head: 'Absence', cell: (item) => formatAmount(item.absenceDeduction), numeric: true, wide: true },
              { head: 'Advance', cell: (item) => formatAmount(item.advanceRecovery), numeric: true, wide: true },
              { head: 'Other', cell: (item) => formatAmount(item.otherDeduction), numeric: true, wide: true },
              {
                head: 'Net pay, ₹',
                cell: (item) => formatAmount(item.netPay),
                numeric: true,
                total: formatAmount(add(...run.items.map((item) => item.netPay))),
              },
              ...(isDraft ? [deductions(run)] : []),
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
