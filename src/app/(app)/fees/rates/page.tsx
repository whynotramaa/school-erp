import type { Metadata } from 'next';
import { addFeeHead, approveFeeTable, setRate } from '@/features/fees/actions';
import { feeTable } from '@/features/fees/queries';
import { getSettings, listClasses } from '@/features/school/queries';
import { requirePage } from '@/shared/access/session';
import { bsMonthOf, formatInstant, formatMonth, today } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { recentMonths } from '@/shared/layout/query';
import { FeesNav } from '@/shared/layout/sections-nav';
import { formatAmount } from '@/shared/money';
import { Alert } from '@/shared/ui/alert';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Fee table' };

export default async function RatesPage() {
  const actor = await requirePage('fees.rates');
  const [{ heads, rates }, classes, { feeTableApprovedAt }] = await Promise.all([feeTable(actor), listClasses(), getSettings()]);
  const priced = heads.filter((head) => head.kind !== 'previous' && head.kind !== 'other');
  return (
    <Page>
      <PageHeader title="Fee table" note="A new amount applies from the month you choose. Invoices already issued never change." />
      <FeesNav rules />
      <div className="grid gap-4">
        {feeTableApprovedAt ? (
          <Alert title={`Approved ${formatInstant(feeTableApprovedAt)}`}>Any change needs a new approval before the next invoices.</Alert>
        ) : (
          <Alert variant="waiting" title="The Principal has not approved this table">
            <p>No invoice can be issued until then.</p>
            <div className="mt-3">
              <ActionDialog
                trigger="Approve the fee table"
                variant="default"
                title="Approve these fees?"
                description="Do this only when the Principal has agreed to every amount."
                action={approveFeeTable}
                submit="Approve fees"
              />
            </div>
          </Alert>
        )}
        <Card>
          <CardHeader
            title="Amounts"
            action={
              <div className="flex flex-wrap gap-2">
                <ActionDialog
                  trigger="Set an amount"
                  size="sm"
                  title="Set an amount"
                  action={setRate}
                  fields={[
                    { name: 'feeHeadId', label: 'Fee', kind: 'select', options: priced.map((head) => ({ value: head.id, label: head.name })) },
                    {
                      name: 'classId',
                      label: 'Class',
                      kind: 'select',
                      blank: 'Every class',
                      options: classes.map((row) => ({ value: row.id, label: row.name })),
                    },
                    { name: 'amount', label: 'Amount, ₹', kind: 'money' },
                    { name: 'effectiveFrom', label: 'From', kind: 'select', value: bsMonthOf(today()), options: recentMonths(12, 24) },
                  ]}
                  submit="Set amount"
                />
                <ActionDialog
                  trigger="Add a fee name"
                  size="sm"
                  title="Add a fee name"
                  description="For one-off charges, such as Books or Picnic."
                  action={addFeeHead}
                  fields={[{ name: 'name', label: 'Name', wide: true }]}
                  submit="Add name"
                />
              </div>
            }
          />
          <DataTable
            rows={rates}
            rowKey={(rate) => rate.id}
            empty="No amounts yet."
            columns={[
              { head: 'Fee', cell: (rate) => rate.headName },
              { head: 'Class', cell: (rate) => rate.className ?? 'Every class' },
              { head: 'From', cell: (rate) => formatMonth(rate.effectiveFrom), wide: true },
              { head: '₹', cell: (rate) => formatAmount(rate.amount), numeric: true },
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
