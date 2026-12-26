import { receiptLines, receiptSummary, type ReceiptContent } from '@/features/fees/receipt';
import { formatMoney } from '@/shared/money';
import { Ticket, TicketLines, TicketPart } from '@/shared/print/ticket';

export function ReceiptView({ content }: { content: ReceiptContent }) {
  return (
    <Ticket>
      <TicketPart first>
        <p className="pt-2 text-sm text-muted-foreground">Paid</p>
        <p className="text-xl font-medium">{formatMoney(content.paid)}</p>
      </TicketPart>
      {content.children.map((child) => (
        <TicketPart key={child.code}>
          <h2 className="font-medium">{child.name}</h2>
          <p className="pb-2 text-sm text-muted-foreground">
            {child.code}, {child.className}
          </p>
          <TicketLines rows={receiptLines(child)} />
        </TicketPart>
      ))}
      <TicketPart>
        <TicketLines rows={receiptSummary(content)} />
      </TicketPart>
    </Ticket>
  );
}
