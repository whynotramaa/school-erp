export type Paisa = number & { readonly __brand: 'Paisa' };

export function paisa(value: number): Paisa {
  if (!Number.isSafeInteger(value)) throw new RangeError('Money must be a whole number of paisa');
  return value as Paisa;
}

export const zero = paisa(0);

export const rupees = (value: number): Paisa => paisa(Math.round(value * 100));

export const add = (...values: readonly number[]): Paisa => paisa(values.reduce((total, value) => total + value, 0));

export const negate = (value: Paisa): Paisa => paisa(value === 0 ? 0 : -value);

export const smaller = (first: Paisa, second: Paisa): Paisa => (first < second ? first : second);

export function divideRounded(amount: number, divisor: number): Paisa {
  if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(divisor) || divisor <= 0) {
    throw new RangeError('Division needs whole numbers and a positive divisor');
  }
  const sign = amount < 0 ? -1 : 1;
  const doubled = Math.abs(amount) * 2 + divisor;
  return paisa(sign * Math.floor(doubled / (divisor * 2)) || 0);
}

export function parseRupees(text: string): Paisa | null {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(text.replaceAll(',', '').trim());
  if (!match) return null;
  return paisa(Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')));
}

const grouping = new Intl.NumberFormat('en-IN');

export function formatAmount(value: number): string {
  const whole = Math.trunc(Math.abs(value) / 100);
  const rest = Math.abs(value) % 100;
  const digits = grouping.format(whole) + (rest === 0 ? '' : `.${String(rest).padStart(2, '0')}`);
  return value < 0 ? `-${digits}` : digits;
}

export const formatMoney = (value: number): string => `${value < 0 ? '-' : ''}₹${formatAmount(Math.abs(value))}`;

export const toRupeeText = (value: number): string => formatAmount(value).replaceAll(',', '');
