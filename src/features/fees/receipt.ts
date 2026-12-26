import type { AdDate } from '@/shared/calendar';
import { formatAmount, formatMoney, type Paisa } from '@/shared/money';

export type ReceiptLine = { description: string; amount: Paisa };

export type ReceiptChild = {
  code: string;
  name: string;
  className: string;
  lines: ReceiptLine[];
  waiver: Paisa;
  subtotal: Paisa;
};

export type ReceiptContent = {
  receivedOn: AdDate;
  familyName: string;
  children: ReceiptChild[];
  total: Paisa;
  paid: Paisa;
  mode: string;
  reference: string;
  remaining: Paisa;
  credit: Paisa;
  receivedBy: string;
};

export const paymentModeNames: Record<string, string> = {
  cash: 'Cash',
  esewa: 'eSewa',
  khalti: 'Khalti',
  nmb_qr: 'NMB Bank QR',
  opening: 'Opening balance',
};

export const receiptLines = (child: ReceiptChild) => [
  ...child.lines.map((line) => ({ label: line.description, value: formatAmount(line.amount) })),
  ...(child.waiver > 0 ? [{ label: 'Sibling waiver', value: formatAmount(-child.waiver) }] : []),
  { label: 'Subtotal', value: formatAmount(child.subtotal), strong: true },
];

export const receiptSummary = (content: ReceiptContent) => [
  { label: 'Family total', value: formatMoney(content.total) },
  { label: 'Paid by', value: [paymentModeNames[content.mode], content.reference].filter(Boolean).join(', ') },
  { label: 'Remaining dues', value: formatMoney(content.remaining), strong: true },
  ...(content.credit > 0 ? [{ label: 'Kept for the next invoice', value: formatMoney(content.credit) }] : []),
  { label: 'Received by', value: content.receivedBy },
];
