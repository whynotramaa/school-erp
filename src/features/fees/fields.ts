import type { FieldSpec } from '@/shared/forms/fields';
import { bsMonthOf, today } from '@/shared/calendar';
import { recentMonths } from '@/shared/layout/query';
import { paymentModeNames } from './receipt';
import { paymentModes, type feeHeads } from './tables';

const chargeable = ['admission', 'exam', 'other'];

export const chargeFields = (heads: readonly (typeof feeHeads.$inferSelect)[]): FieldSpec[] => [
  {
    name: 'feeHeadId',
    label: 'Fee',
    kind: 'select',
    blank: 'Choose a fee',
    options: heads.filter((head) => chargeable.includes(head.kind)).map((head) => ({ value: head.id, label: head.name })),
  },
  { name: 'amount', label: 'Amount for each student, ₹', kind: 'money' },
  { name: 'month', label: 'Goes on the invoice for', kind: 'select', value: bsMonthOf(today()), options: recentMonths(6, 7).toReversed() },
  { name: 'description', label: 'Description', hint: 'Such as Books, or Picnic' },
];

export const modeField: FieldSpec = {
  name: 'mode',
  label: 'Paid by',
  kind: 'select',
  value: 'cash',
  options: paymentModes.map((mode) => ({ value: mode, label: paymentModeNames[mode] ?? mode })),
};
