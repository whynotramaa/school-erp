import { bsMonth, bsMonthOf, formatMonth, shiftMonth, today, type BsMonth } from '@/shared/calendar';

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function readQuery(searchParams: SearchParams): Promise<(name: string) => string> {
  const values = await searchParams;
  return (name) => {
    const value = values[name];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
  };
}

export const pageNumber = (text: string): number => Math.min(10_000, Math.max(1, Math.trunc(Number(text)) || 1));

export function monthFrom(text: string): BsMonth {
  try {
    return bsMonth(Number(text));
  } catch {
    return bsMonthOf(today());
  }
}

export const recentMonths = (ahead = 0, count = 14) =>
  Array.from({ length: count }, (_, index) => {
    const month = shiftMonth(bsMonthOf(today()), ahead - index);
    return { value: month, label: formatMonth(month) };
  });
