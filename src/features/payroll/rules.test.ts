import { expect, it } from 'vitest';
import { adDate, datesBetween } from '@/shared/calendar';
import { paisa, rupees } from '@/shared/money';
import { absenceDeduction, netPay, recoverAdvances, unpaidHalfDays, workingDays } from './rules';

it('counts only unpaid absence', () => {
  expect(
    unpaidHalfDays([
      { dayPart: 'absent', payDecision: 'unpaid' },
      { dayPart: 'half', payDecision: 'unpaid' },
      { dayPart: 'absent', payDecision: 'paid' },
      { dayPart: 'absent', payDecision: 'undecided' },
      { dayPart: 'full', payDecision: 'paid' },
    ]),
  ).toBe(3);
});

it('takes a thirtieth for a day and half of that for a half day', () => {
  expect(absenceDeduction(rupees(30_000), 2)).toBe(rupees(1000));
  expect(absenceDeduction(rupees(30_000), 1)).toBe(rupees(500));
  expect(absenceDeduction(rupees(20_000), 2)).toBe(66_667);
  expect(absenceDeduction(rupees(20_000), 62)).toBe(rupees(20_000));
});

it('subtracts every deduction', () => {
  expect(netPay({ salary: rupees(20_000), absence: rupees(1000), advance: rupees(5000), other: rupees(500) })).toBe(
    rupees(13_500),
  );
});

it('leaves out Saturdays, holidays, and days outside employment', () => {
  const dates = datesBetween(adDate('2026-12-20'), adDate('2026-12-31'));
  const days = workingDays(dates, 6, new Set([adDate('2026-12-25')]), {
    startedOn: adDate('2026-12-22'),
    endedOn: adDate('2026-12-29'),
  });
  expect(days).toEqual(['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-27', '2026-12-28', '2026-12-29']);
});

it('recovers the oldest advance first and never more than was given', () => {
  const advances = [
    { id: 'old', remaining: paisa(300) },
    { id: 'new', remaining: paisa(500) },
  ];
  expect(recoverAdvances(advances, paisa(400))).toEqual([
    { id: 'old', amount: 300 },
    { id: 'new', amount: 100 },
  ]);
  expect(recoverAdvances(advances, paisa(9000)).reduce((sum, part) => sum + part.amount, 0)).toBe(800);
});
