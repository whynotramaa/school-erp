import type { Metadata } from 'next';
import { addCharges } from '@/features/fees/actions';
import { chargeFields } from '@/features/fees/fields';
import { feeTable, waitingCharges } from '@/features/fees/queries';
import { listClasses } from '@/features/school/queries';
import { requirePage } from '@/shared/access/session';
import { formatMonth } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { DataTable } from '@/shared/layout/data-table';
import { FeesNav } from '@/shared/layout/sections-nav';
import { formatAmount } from '@/shared/money';
import { Card, CardHeader } from '@/shared/ui/card';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'One-off charges' };

export default async function ChargesPage() {
  const actor = await requirePage('fees.charge');
  const [{ heads }, classes, waiting] = await Promise.all([feeTable(actor), listClasses(), waitingCharges(actor)]);
  return (
    <Page>
      <PageHeader title="One-off charges" note="Admission, exam, book and other fees. Each one goes on the invoice for its month. For one student, open the family’s account." />
      <FeesNav rules={actor.role === 'admin'} />
      <Card>
        <CardHeader
          title="Waiting for the next invoice"
          action={
            <ActionDialog
              trigger="Charge a class"
              size="sm"
              title="Charge a whole class"
              description="Every active student in the class gets this charge."
              action={addCharges}
              fixed={{ target: 'class' }}
              fields={[
                {
                  name: 'classId',
                  label: 'Class',
                  kind: 'select',
                  blank: 'Choose a class',
                  wide: true,
                  options: classes.map((row) => ({ value: row.id, label: row.name })),
                },
                ...chargeFields(heads),
              ]}
              submit="Add charges"
            />
          }
        />
        <DataTable
          rows={waiting}
          rowKey={(charge) => charge.id}
          empty="Every charge is on an invoice."
          columns={[
            {
              head: 'Student',
              cell: (charge) => (
                <>
                  <span className="block">{charge.name}</span>
                  <span className="block text-sm text-muted-foreground">{charge.code}</span>
                </>
              ),
            },
            { head: 'Charge', cell: (charge) => charge.description },
            { head: 'Month', cell: (charge) => formatMonth(charge.billingMonth), wide: true },
            { head: '₹', cell: (charge) => formatAmount(charge.amount), numeric: true },
          ]}
        />
      </Card>
    </Page>
  );
}
