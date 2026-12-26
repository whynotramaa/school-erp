import { expect, it } from 'vitest';
import { divideRounded, formatMoney, paisa, parseRupees } from '.';

it('rejects fractions of a paisa', () => {
  expect(() => paisa(0.5)).toThrow();
});

it('rounds half up once', () => {
  expect(divideRounded(100, 30)).toBe(3);
  expect(divideRounded(105, 30)).toBe(4);
  expect(divideRounded(2_000_000, 30)).toBe(66_667);
  expect(divideRounded(0, 30)).toBe(0);
});

it('reads and shows rupees', () => {
  expect(parseRupees('1,250.5')).toBe(125_050);
  expect(parseRupees('0.05')).toBe(5);
  expect(parseRupees('-5')).toBeNull();
  expect(parseRupees('1.234')).toBeNull();
  expect(formatMoney(12_345_600)).toBe('₹1,23,456');
  expect(formatMoney(-5)).toBe('-₹0.05');
});
