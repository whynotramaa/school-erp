import { weekdayOf, type AdDate } from '@/shared/calendar';
import { add, divideRounded, paisa, smaller, type Paisa } from '@/shared/money';

export type StaffDay = { dayPart: 'full' | 'half' | 'absent'; payDecision: 'undecided' | 'paid' | 'unpaid' };

export const unpaidHalfDays = (days: readonly StaffDay[]): number =>
  days.reduce(
    (total, day) => total + (day.payDecision !== 'unpaid' || day.dayPart === 'full' ? 0 : day.dayPart === 'half' ? 1 : 2),
    0,
  );

export const absenceDeduction = (salary: Paisa, halfDays: number): Paisa =>
  smaller(salary, divideRounded(salary * halfDays, 60));

export type PayParts = { salary: Paisa; absence: Paisa; advance: Paisa; other: Paisa };

export const netPay = ({ salary, absence, advance, other }: PayParts): Paisa =>
  paisa(salary - add(absence, advance, other));

export function workingDays(
  dates: readonly AdDate[],
  weeklyHoliday: number,
  holidays: ReadonlySet<AdDate>,
  employment: { startedOn: AdDate; endedOn: AdDate | null },
): AdDate[] {
  return dates.filter(
    (date) =>
      weekdayOf(date) !== weeklyHoliday &&
      !holidays.has(date) &&
      date >= employment.startedOn &&
      (employment.endedOn === null || date <= employment.endedOn),
  );
}

export type OpenAdvance = { id: string; remaining: Paisa };

export function recoverAdvances(advances: readonly OpenAdvance[], amount: Paisa): { id: string; amount: Paisa }[] {
  const recovered: { id: string; amount: Paisa }[] = [];
  let left = amount;
  for (const advance of advances) {
    if (left === 0) break;
    const used = smaller(advance.remaining, left);
    if (used > 0) recovered.push({ id: advance.id, amount: used });
    left = paisa(left - used);
  }
  return recovered;
}
