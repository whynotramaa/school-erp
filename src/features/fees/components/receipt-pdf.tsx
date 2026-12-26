import { Document, Page, Text, View } from '@react-pdf/renderer';
import { receiptLines, receiptSummary, type ReceiptContent } from '@/features/fees/receipt';
import { formatAd, formatBs } from '@/shared/calendar';
import { formatMoney } from '@/shared/money';
import { PageNumbers, paper, SchoolHeader, type Letterhead } from '@/shared/print/letterhead';
import { paperWidths, TicketPart } from '@/shared/print/ticket-pdf';

export type PaperSize = 'A5' | 'A6';

const sizes: Record<PaperSize, { font: number; margin: number; padding: number }> = {
  A5: { font: 9, margin: 24, padding: 18 },
  A6: { font: 7, margin: 14, padding: 12 },
};

type Line = { label: string; value: string; strong?: boolean };

const Lines = ({ rows }: { rows: readonly Line[] }) =>
  rows.map((row, index) => (
    <View key={index} style={[paper.row, row.strong ? paper.strong : {}]}>
      <Text style={paper.label}>{row.label}</Text>
      <Text style={[paper.amount, { maxWidth: '60%' }]}>{row.value}</Text>
    </View>
  ));

export function ReceiptPdf({
  size,
  school,
  number,
  content,
  mark,
}: {
  size: PaperSize;
  school: Letterhead;
  number: string;
  content: ReceiptContent;
  mark: 'Copy' | 'Cancelled' | '';
}) {
  const { font, margin, padding } = sizes[size];
  const part = { width: paperWidths[size] - margin * 2, padding };
  return (
    <Document title={`Receipt ${number}`} language="en">
      <Page size={size} style={[paper.page, { padding: margin, fontSize: font }]}>
        <TicketPart {...part} place="top">
          <SchoolHeader school={school} size={font} document="Receipt" mark={mark} />
          <View style={[paper.well, paper.row, { marginTop: font * 1.2, padding: font }]}>
            <View>
              <Text style={paper.quiet}>Paid</Text>
              <Text style={[paper.strong, { fontSize: font * 2.2, lineHeight: 1.2 }]}>{formatMoney(content.paid)}</Text>
            </View>
            <View style={[paper.label, paper.amount]}>
              <Text style={paper.strong}>{number}</Text>
              <Text>{formatBs(content.receivedOn)}</Text>
              <Text style={paper.quiet}>{formatAd(content.receivedOn)}</Text>
            </View>
          </View>
          <Text style={{ marginTop: font * 0.8 }}>Family of {content.familyName}</Text>
        </TicketPart>
        {content.children.map((child) => (
          <TicketPart key={child.code} {...part} wrap={child.lines.length > 12}>
            <Text style={paper.strong}>{child.name}</Text>
            <Text style={[paper.quiet, { marginBottom: font * 0.4 }]}>
              {child.code}, {child.className}
            </Text>
            <Lines rows={receiptLines(child)} />
          </TicketPart>
        ))}
        <TicketPart {...part} place="bottom">
          <Lines rows={receiptSummary(content)} />
        </TicketPart>
        <PageNumbers size={font} />
      </Page>
    </Document>
  );
}
