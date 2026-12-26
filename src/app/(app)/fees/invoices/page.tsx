import type { Metadata } from 'next';
import { runInvoices } from '@/features/fees/actions';
import { invoicePreview, listInvoices } from '@/features/fees/queries';
import { getSettings, yearOn } from '@/features/school/queries';
import { requirePage } from '@/shared/access/session';
import { bsMonthOf, formatMonth, monthStart, today } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { Filters } from '@/shared/layout/filters';
import { monthFrom, readQuery, recentMonths, type SearchParams } from '@/shared/layout/query';
import { FeesNav } from '@/shared/layout/sections-nav';
import { TextLink } from '@/shared/layout/text-link';
import { add, formatAmount } from '@/shared/money';
import { Alert } from '@/shared/ui/alert';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'Invoices' };

export default async function InvoicesPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('fees.invoice');
  const month = monthFrom((await readQuery(searchParams))('month'));
  const [year, issued, { feeTableApprovedAt }] = await Promise.all([yearOn(monthStart(month)), listInvoices(actor, month), getSettings()]);
  const drafts = year ? await invoicePreview(actor, month) : [];
  const ready = drafts.flatMap(({ draft, ...student }) => (draft.kind === 'ready' ? [{ ...student, ...draft }] : []));
  const held = drafts.flatMap(({ draft, ...student }) => (draft.kind === 'held' ? [{ ...student, reason: draft.reason }] : []));
  const readyTotal = add(...ready.map((row) => row.total));
  const canRun = ready.length > 0 && feeTableApprovedAt !== null && month <= bsMonthOf(today());
  return (
    <Page>
      <PageHeader
        title="Invoices"
        note="One invoice for each student, each month. Running a month again only bills students who do not have one."
        actions={
          canRun ? (
            <ActionDialog
              trigger={`Issue ${ready.length} invoices`}
              variant="accent"
              title={`Issue ${ready.length} invoices for ${formatMonth(month)}?`}
              description={`The total is ₹${formatAmount(readyTotal)}. An issued invoice never changes. Mistakes are reversed, not edited.`}
              action={runInvoices}
              fixed={{ month }}
              submit="Issue invoices"
            />
          ) : null
        }
      />
      <FeesNav rules={actor.role === 'admin'} />
      <div className="grid gap-4">
        <Filters path="/fees/invoices" fields={[{ name: 'month', label: 'Month', kind: 'select', value: month, options: recentMonths(1) }]} />
        {!year && <Alert variant="waiting" title={`${formatMonth(month)} is outside the school years in Settings`} />}
        {!feeTableApprovedAt && (
          <Alert variant="waiting" title="Invoices cannot be issued yet">
            The Principal must approve the fee table first.
          </Alert>
        )}
        {held.length > 0 && (
          <Card>
            <CardHeader title={`${held.length} held`} note="Fix these, then run the month again." />
            <DataTable
              rows={held}
              rowKey={(row) => row.studentId}
              empty=""
              columns={[
                {
                  head: 'Student',
                  cell: (row) => (actor.role === 'admin' ? <TextLink href={`/students/${row.studentId}`}>{row.name}</TextLink> : row.name),
                },
                { head: 'Class', cell: (row) => row.className, wide: true },
                { head: 'Why', cell: (row) => row.reason },
              ]}
            />
          </Card>
        )}
        {ready.length > 0 && (
          <Card>
            <CardHeader title={`${ready.length} ready to issue`} note="Nothing has been charged yet." />
            <DataTable
              rows={ready}
              rowKey={(row) => row.studentId}
              empty=""
              columns={[
                { head: 'Student', cell: (row) => row.name, total: 'Total' },
                { head: 'Class', cell: (row) => row.className },
                {
                  head: 'Fees',
                  cell: (row) => row.lines.map((line) => `${line.description}${line.waived ? ' (waived)' : ''}`).join(', '),
                  wide: true,
                },
                { head: '₹', cell: (row) => formatAmount(row.total), numeric: true, total: formatAmount(readyTotal) },
              ]}
            />
          </Card>
        )}
        <Card>
          <CardHeader title={`${issued.length} issued`} />
          <DataTable
            rows={issued}
            rowKey={(invoice) => invoice.id}
            empty={`No invoices for ${formatMonth(month)} yet.`}
            columns={[
              { head: 'Student', cell: (invoice) => <TextLink href={`/fees/invoices/${invoice.id}`}>{invoice.name}</TextLink>, total: 'Total' },
              { head: 'Class', cell: (invoice) => invoice.className },
              { head: 'Previous, ₹', cell: (invoice) => formatAmount(invoice.previousBalance), numeric: true, wide: true },
              {
                head: 'This month, ₹',
                cell: (invoice) => formatAmount(invoice.total),
                numeric: true,
                total: formatAmount(add(...issued.map((invoice) => invoice.total))),
              },
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
