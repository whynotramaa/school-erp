import { describe, expect, it } from 'vitest';
import { required } from '@/shared/errors';
import {
  adDate,
  addDays,
  bsMonth,
  bsMonthOf,
  bsText,
  dateOf,
  fromBs,
  lastBsYear,
  monthEnd,
  monthStart,
  parseAdDate,
  parseBsDate,
  shiftMonth,
  toBs,
} from '.';

describe('B.S. calendar', () => {
  it.each([
    [2083, 1, 1, '2026-04-14'],
    [2084, 1, 1, '2027-04-14'],
    [2084, 3, 1, '2027-06-15'],
    [2085, 1, 1, '2028-04-13'],
    [2085, 6, 1, '2028-09-16'],
  ])('matches the published calendar for %i-%i-%i', (year, month, day, expected) => {
    expect(fromBs({ year, month, day })).toBe(expected);
    expect(toBs(adDate(expected))).toEqual({ year, month, day });
  });

  it('crosses every year end from 2080 without a gap', () => {
    for (let year = 2080; year < lastBsYear; year += 1) {
      const newYear = required(fromBs({ year: year + 1, month: 1, day: 1 }));
      const lastDay = toBs(addDays(newYear, -1));
      expect(lastDay.year).toBe(year);
      expect(lastDay.month).toBe(12);
    }
  });

  it('round trips every day for ten years', () => {
    for (let date = adDate('2023-04-14'); date < '2033-04-14'; date = addDays(date, 1)) {
      expect(parseBsDate(bsText(date))).toBe(date);
    }
  });

  it('rejects days that do not exist', () => {
    expect(fromBs({ year: 2084, month: 2, day: 32 })).toBeNull();
    expect(fromBs({ year: 2083, month: 13, day: 1 })).toBeNull();
    expect(parseAdDate('2027-02-29')).toBeNull();
    expect(parseBsDate('today')).toBeNull();
  });

  it('moves billing months across a year end', () => {
    expect(shiftMonth(bsMonth(208312), 1)).toBe(208401);
    expect(shiftMonth(bsMonth(208401), -1)).toBe(208312);
    expect(addDays(monthEnd(bsMonth(208312)), 1)).toBe(monthStart(bsMonth(208401)));
    expect(bsMonthOf(adDate('2026-12-26'))).toBe(208309);
  });

  it('uses Kathmandu time to decide the day', () => {
    expect(dateOf(new Date('2026-12-26T18:14:00Z'))).toBe('2026-12-26');
    expect(dateOf(new Date('2026-12-26T18:15:00Z'))).toBe('2026-12-27');
  });
});
