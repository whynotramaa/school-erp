import Link from 'next/link';
import { reverseCharge } from '@/features/fees/actions';
import { getInvoice } from '@/features/fees/queries';
import { letterhead } from '@/features/school/queries';
import type { Actor } from '@/shared/access/actor';
import { orNotFound, pageId } from '@/shared/access/session';
import { dateOf, formatBs, formatDate, formatMonth } from '@/shared/calendar';
import { ActionDialog } from '@/shared/forms/action-dialog';
import { Amount } from '@/shared/layout/amount';
import { DataTable, type Column } from '@/shared/layout/data-table';
import { add, formatAmount, formatMoney, paisa } from '@/shared/money';
import { Ticket, TicketPart } from '@/shared/print/ticket';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Page, PageHeader } from '@/shared/ui/page';
import { PrintInvoice } from './print-invoice';

type Line = Awaited<ReturnType<typeof getInvoice>>['lines'][number];

export async function InvoiceScreen({ actor, id }: { actor: Actor; id: string }) {
  const [invoice, school] = await Promise.all([orNotFound(getInvoice(actor, pageId(id))), letterhead()]);
  const { student, lines, previousBalance, billingMonth, className } = invoice;
  const reversedIds = new Set(lines.filter((line) => line.reversedOn).map((line) => line.id));
  const isReversed = (line: Line) => reversedIds.has(line.id) || (line.waivesLineId !== null && reversedIds.has(line.waivesLineId));
  const standing = lines.filter((line) => !isReversed(line));
  const total = paisa(add(...standing.map((line) => line.amount)) + previousBalance);
  const issuedOn = dateOf(invoice.issuedAt);
  const change: Column<Line> = {
    head: 'Change',
    actions: true,
    cell: (line) =>
      !isReversed(line) &&
      line.waivesLineId === null && (
        <ActionDialog
          trigger="Reverse"
          size="sm"
          title={`Reverse ${line.description}?`}
          description="The charge stays on this invoice, marked as reversed. Money already paid towards it goes to other dues, or is kept as credit."
          action={reverseCharge}
          fixed={{ lineId: line.id }}
          fields={[{ name: 'reason', label: 'Reason', kind: 'longText' }]}
          submit="Hold to reverse"
          hold
        />
      ),
  };
  return (
    <Page>
      <PageHeader
        back={actor.role === 'parent' ? { href: '/family/fees', label: 'Fees' } : { href: '/fees/invoices', label: 'Invoices' }}
        title={`${student.name}, ${formatMonth(billingMonth)}`}
        note={`${student.code}, ${className}. Issued ${formatDate(issuedOn)}.`}
        actions={
          <>
            <PrintInvoice
              school={school}
              invoice={{
                month: billingMonth,
                issuedOn,
                studentName: student.name,
                studentCode: student.code,
                className,
                previousBalance,
                lines: standing.map(({ id, description, amount }) => ({ id, description, amount })),
                total,
              }}
            />
            {actor.role !== 'parent' && (
              <Button asChild variant="secondary">
                <Link href={`/fees/families/${student.familyId}`}>Family account</Link>
              </Button>
            )}
          </>
        }
      />
      <Ticket wide>
        <TicketPart first>
          <p className="pt-2 text-sm text-muted-foreground">Total for {formatMonth(billingMonth)}</p>
          <p className="text-xl font-medium">{formatMoney(total)}</p>
        </TicketPart>
        <TicketPart flush>
          <DataTable
            rows={lines}
            rowKey={(line) => line.id}
            empty="This invoice has no charges."
            columns={[
              {
                head: 'Fee',
                cell: (line) => (
                  <>
                    <span className="block">{line.description}</span>
                    {line.reversedOn && (
                      <span className="mt-1 block text-sm text-muted-foreground">
                        <Badge variant="reversed">Reversed</Badge> {formatBs(line.reversedOn)}, {line.reversalReason}
                      </span>
                    )}
                  </>
                ),
                total: (
                  <>
                    <span className="block">Previous balance</span>
                    <span className="block">Total</span>
                  </>
                ),
              },
              {
                head: '₹',
                cell: (line) => <Amount value={line.amount} cancelled={isReversed(line)} />,
                numeric: true,
                total: (
                  <>
                    <span className="block">{formatAmount(previousBalance)}</span>
                    <span className="block">{formatAmount(total)}</span>
                  </>
                ),
              },
              ...(actor.role === 'admin' ? [change] : []),
            ]}
          />
        </TicketPart>
      </Ticket>
    </Page>
  );
}
