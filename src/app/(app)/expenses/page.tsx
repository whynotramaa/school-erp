import type { Metadata } from 'next';
import { addCategory, voidExpense } from '@/features/expenses/actions';
import { ExpenseForm } from '@/features/expenses/components/expense-form';
import { listCategories, listExpenses } from '@/features/expenses/service';
import { modeField } from '@/features/fees/fields';
import { paymentModeNames } from '@/features/fees/receipt';
import { requirePage } from '@/shared/access/session';
import { bsText, formatBs, formatMonth, monthEnd, monthStart, today } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { Amount } from '@/shared/layout/amount';
import { DataTable, type Column } from '@/shared/layout/data-table';
import { Filters } from '@/shared/layout/filters';
import { monthFrom, readQuery, recentMonths, type SearchParams } from '@/shared/layout/query';
import { add, formatAmount, formatMoney } from '@/shared/money';
import { Badge } from '@/shared/ui/badge';
import { Bars } from '@/shared/ui/bars';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';
import { Stat } from '@/shared/ui/stat';

export const metadata: Metadata = { title: 'Expenses' };

type Expense = Awaited<ReturnType<typeof listExpenses>>[number];

const cancel: Column<Expense> = {
  head: 'Change',
  actions: true,
  cell: (expense) =>
    !expense.voidedAt && (
      <ActionDialog
        trigger="Cancel expense"
        size="sm"
        title={`Cancel this expense of ${formatMoney(expense.amount)}?`}
        description="It stays in the list, marked as cancelled, and leaves the totals."
        action={voidExpense}
        fixed={{ expenseId: expense.id }}
        fields={[{ name: 'reason', label: 'Reason', kind: 'longText' }]}
        submit="Cancel expense"
        destructive
      />
    ),
};

export default async function ExpensesPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('expenses.record');
  const query = await readQuery(searchParams);
  const month = monthFrom(query('month'));
  const [categories, expenses] = await Promise.all([listCategories(), listExpenses(actor, monthStart(month), monthEnd(month))]);
  const counted = expenses.filter((expense) => !expense.voidedAt);
  const total = add(...counted.map((expense) => expense.amount));
  const byCategory = [...Map.groupBy(counted, (expense) => expense.category)]
    .map(([label, rows]) => ({ label, value: add(...rows.map((row) => row.amount)) }))
    .toSorted((first, second) => second.value - first.value)
    .map((row) => ({ ...row, shown: formatAmount(row.value) }));
  return (
    <Page>
      <PageHeader
        title="Expenses"
        note="Salaries are not counted here."
        actions={
          <>
            <ActionDialog
              trigger="Add a category"
              title="Add a category"
              action={addCategory}
              fields={[{ name: 'name', label: 'Name', wide: true }]}
              submit="Add category"
            />
            <ExpenseForm
              startOpen={query('record') === 'yes'}
              fields={[
                { name: 'amount', label: 'Amount, ₹', kind: 'money' },
                {
                  name: 'categoryId',
                  label: 'Category',
                  kind: 'select',
                  blank: 'Choose a category',
                  options: categories.map((category) => ({ value: category.id, label: category.name })),
                },
                { name: 'date', label: 'Date, B.S.', kind: 'date', value: bsText(today()) },
                modeField,
                { name: 'note', optional: true, label: 'What it was for', wide: true },
              ]}
            />
          </>
        }
      />
      <div className="grid gap-4">
        <Filters path="/expenses" fields={[{ name: 'month', label: 'Month', kind: 'select', value: month, options: recentMonths() }]} />
        {byCategory.length > 1 && (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Stat label={`Spent in ${formatMonth(month)}`} icon="expenses" tone="peach" value={formatMoney(total)} />
            <Card>
              <CardHeader title="Spent in ₹, by category" />
              <CardBody>
                <Bars items={byCategory} tone="peach" />
              </CardBody>
            </Card>
          </div>
        )}
        <Card>
          <DataTable
            rows={expenses}
            rowKey={(expense) => expense.id}
            empty={`No expenses in ${formatMonth(month)}.`}
            columns={[
              { head: 'Date', cell: (expense) => formatBs(expense.date), total: 'Total' },
              {
                head: 'Expense',
                cell: (expense) => (
                  <>
                    <span className="block">{expense.category}</span>
                    <span className="block text-sm text-muted-foreground">{expense.note}</span>
                    {expense.voidedAt && (
                      <span className="mt-1 block text-sm text-muted-foreground">
                        <Badge variant="cancelled" className="mr-2">Cancelled</Badge>
                        {expense.voidReason}
                      </span>
                    )}
                  </>
                ),
              },
              { head: 'Paid by', cell: (expense) => paymentModeNames[expense.mode], wide: true },
              {
                head: 'Bill',
                cell: (expense) =>
                  expense.photoOf && (
                    <a href={`/api/expenses/${expense.id}/photo`} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
                      Photo
                    </a>
                  ),
                wide: true,
              },
              {
                head: '₹',
                cell: (expense) => <Amount value={expense.amount} cancelled={expense.voidedAt !== null} />,
                numeric: true,
                total: formatAmount(total),
              },
              ...(actor.role === 'admin' ? [cancel] : []),
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}
