import { Document, Page, Text, View } from '@react-pdf/renderer';
import { formatDate, formatMonth, type AdDate, type BsMonth } from '@/shared/calendar';
import { formatAmount, formatMoney } from '@/shared/money';
import { PageNumbers, paper, SchoolHeader, type Letterhead } from '@/shared/print/letterhead';
import { paperWidths, TicketPart } from '@/shared/print/ticket-pdf';

export type InvoiceSheet = {
  month: BsMonth;
  issuedOn: AdDate;
  studentName: string;
  studentCode: string;
  className: string;
  previousBalance: number;
  lines: readonly { id: string; description: string; amount: number }[];
  total: number;
};

export function InvoicePdf({ school, invoice }: { school: Letterhead; invoice: InvoiceSheet }) {
  const rows = [
    ...(invoice.previousBalance === 0 ? [] : [{ id: 'previous', description: 'Previous balance', amount: invoice.previousBalance }]),
    ...invoice.lines,
  ];
  const part = { width: paperWidths.A5 - 48, padding: 18 };
  return (
    <Document title={`Invoice, ${invoice.studentCode}, ${formatMonth(invoice.month)}`} language="en">
      <Page size="A5" style={[paper.page, { padding: 24, fontSize: 9 }]}>
        <TicketPart {...part} place="top">
          <SchoolHeader school={school} size={9} document="Invoice" />
          <View style={[paper.well, { marginTop: 11, padding: 9 }]}>
            <Text style={paper.quiet}>Total for {formatMonth(invoice.month)}</Text>
            <Text style={[paper.strong, { fontSize: 21, lineHeight: 1.2 }]}>{formatMoney(invoice.total)}</Text>
          </View>
        </TicketPart>
        <TicketPart {...part}>
          <Text style={paper.strong}>{invoice.studentName}</Text>
          <Text style={paper.quiet}>
            {invoice.studentCode}, {invoice.className}
          </Text>
          <Text style={paper.quiet}>Issued {formatDate(invoice.issuedOn)}</Text>
        </TicketPart>
        <TicketPart {...part} place="bottom" wrap={rows.length > 20}>
          {rows.map((line) => (
            <View key={line.id} wrap={false} style={[paper.row, { paddingVertical: 2 }]}>
              <Text style={paper.label}>{line.description}</Text>
              <Text style={paper.amount}>{formatAmount(line.amount)}</Text>
            </View>
          ))}
          <View wrap={false} style={[paper.row, paper.rule, paper.strong, { marginTop: 4, paddingTop: 6 }]}>
            <Text style={paper.label}>Total</Text>
            <Text style={paper.amount}>{formatMoney(invoice.total)}</Text>
          </View>
        </TicketPart>
        <PageNumbers size={9} />
      </Page>
    </Document>
  );
}
