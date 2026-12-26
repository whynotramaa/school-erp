import type { FieldSpec } from '@/shared/forms/fields';
import { bsText, clockText, today, type AdDate } from '@/shared/calendar';
import { toRupeeText } from '@/shared/money';
import type { staff, staffAttendance } from './tables';

type Person = typeof staff.$inferSelect;
type Day = typeof staffAttendance.$inferSelect;

export const dayPartNames = { full: 'Full day', half: 'Half day', absent: 'Absent' };
export const payDecisionNames = { undecided: 'Not decided', paid: 'Paid', unpaid: 'Unpaid' };

const optionsOf = (names: Record<string, string>) => Object.entries(names).map(([value, label]) => ({ value, label }));

export const staffFields = (person?: Person): FieldSpec[] => [
  { name: 'name', label: 'Name', value: person?.name ?? '' },
  { name: 'position', label: 'Position', value: person?.position ?? '', hint: 'Such as Teacher or Cleaner' },
  { name: 'phone', label: 'Phone', optional: true, kind: 'tel', value: person?.phone ?? '' },
  { name: 'monthlySalary', label: 'Monthly salary, ₹', kind: 'money', value: person ? toRupeeText(person.monthlySalary) : '' },
  { name: 'startedOn', label: 'First day, B.S.', kind: 'date', value: bsText(person?.startedOn ?? today()) },
];

export const dayFields = (date: AdDate, day?: Day): FieldSpec[] => [
  { name: 'date', label: 'Date, B.S.', kind: 'date', value: bsText(date) },
  { name: 'dayPart', label: 'Attendance', kind: 'choice', wide: true, value: day?.dayPart ?? 'full', options: optionsOf(dayPartNames) },
  { name: 'arrivedAt', label: 'Arrived', optional: true, kind: 'time', value: day?.arrivedAt ? clockText(day.arrivedAt) : '' },
  { name: 'departedAt', label: 'Left', optional: true, kind: 'time', value: day?.departedAt ? clockText(day.departedAt) : '' },
  {
    name: 'payDecision',
    label: 'Pay for the time away',
    kind: 'choice',
    wide: true,
    value: day?.payDecision ?? 'undecided',
    options: optionsOf(payDecisionNames),
    hint: 'A full day is always paid',
  },
  { name: 'note', label: 'Note', optional: true, value: day?.note ?? '' },
];
