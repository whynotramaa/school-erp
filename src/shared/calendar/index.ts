import NepaliDate from 'nepali-date-converter';

export type AdDate = string & { readonly __brand: 'AdDate' };
export type BsMonth = number & { readonly __brand: 'BsMonth' };
export type BsDate = { year: number; month: number; day: number };

export const firstBsYear = 2000;
export const lastBsYear = 2089;

export const bsMonthNames = [
  'Baishakh',
  'Jestha',
  'Asar',
  'Shrawan',
  'Bhadra',
  'Asoj',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
] as const;

const adMonthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const pad = (value: number) => String(value).padStart(2, '0');

const partsOf = (date: AdDate) => {
  const [year = 0, month = 0, day = 0] = date.split('-').map(Number);
  return { year, month, day };
};

const utcOf = (date: AdDate) => {
  const { year, month, day } = partsOf(date);
  return Date.UTC(year, month - 1, day);
};

export function parseAdDate(text: string): AdDate | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const time = Date.parse(`${text}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== text) return null;
  return text as AdDate;
}

export function adDate(text: string): AdDate {
  const date = parseAdDate(text);
  if (!date) throw new RangeError(`Not a date: ${text}`);
  return date;
}

export const addDays = (date: AdDate, days: number): AdDate =>
  adDate(new Date(utcOf(date) + days * 86_400_000).toISOString().slice(0, 10));

export const weekdayOf = (date: AdDate): number => new Date(utcOf(date)).getUTCDay();

export const weekdayName = (weekday: number): string => weekdayNames[weekday] ?? '';

export function toBs(date: AdDate): BsDate {
  const { year, month, day } = partsOf(date);
  const bs = new NepaliDate(new Date(year, month - 1, day)).getBS();
  return { year: bs.year, month: bs.month + 1, day: bs.date };
}

export function fromBs({ year, month, day }: BsDate): AdDate | null {
  if (year < firstBsYear || year > lastBsYear || month < 1 || month > 12 || day < 1 || day > 32) return null;
  const ad = new NepaliDate(year, month - 1, day).getAD();
  const date = adDate(`${ad.year}-${pad(ad.month + 1)}-${pad(ad.date)}`);
  const roundTrip = toBs(date);
  return roundTrip.year === year && roundTrip.month === month && roundTrip.day === day ? date : null;
}

export function parseBsDate(text: string): AdDate | null {
  const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text.trim());
  return match ? fromBs({ year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }) : null;
}

export const bsText = (date: AdDate): string => {
  const bs = toBs(date);
  return `${bs.year}-${pad(bs.month)}-${pad(bs.day)}`;
};

export function bsMonth(value: number): BsMonth {
  const year = Math.floor(value / 100);
  const month = value % 100;
  if (!Number.isInteger(value) || year < firstBsYear || year > lastBsYear || month < 1 || month > 12) {
    throw new RangeError(`Not a B.S. month: ${value}`);
  }
  return value as BsMonth;
}

export const bsMonthOf = (date: AdDate): BsMonth => {
  const bs = toBs(date);
  return bsMonth(bs.year * 100 + bs.month);
};

export function shiftMonth(month: BsMonth, by: number): BsMonth {
  const index = Math.floor(month / 100) * 12 + (month % 100) - 1 + by;
  return bsMonth(Math.floor(index / 12) * 100 + (index % 12) + 1);
}

export const bsYearOf = (month: BsMonth): number => Math.floor(month / 100);

export function monthStart(month: BsMonth): AdDate {
  const start = fromBs({ year: Math.floor(month / 100), month: month % 100, day: 1 });
  if (!start) throw new RangeError(`No start date for ${month}`);
  return start;
}

export const monthEnd = (month: BsMonth): AdDate => addDays(monthStart(shiftMonth(month, 1)), -1);

export function datesBetween(from: AdDate, to: AdDate): AdDate[] {
  const dates: AdDate[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

export const formatMonth = (month: BsMonth): string => `${bsMonthNames[(month % 100) - 1]} ${bsYearOf(month)}`;

export const formatBs = (date: AdDate): string => {
  const bs = toBs(date);
  return `${bs.day} ${bsMonthNames[bs.month - 1]} ${bs.year}`;
};

export const formatAd = (date: AdDate): string => {
  const { year, month, day } = partsOf(date);
  return `${day} ${adMonthNames[month - 1]} ${year}`;
};

export const formatDate = (date: AdDate): string => `${formatBs(date)} (${formatAd(date)})`;

const kathmanduDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kathmandu',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const kathmanduTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kathmandu',
  hour: 'numeric',
  minute: '2-digit',
});

export const dateOf = (instant: Date): AdDate => adDate(kathmanduDate.format(instant));

export const today = (): AdDate => dateOf(new Date());

export const formatTime = (instant: Date): string => kathmanduTime.format(instant);

const kathmanduClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', hour: '2-digit', minute: '2-digit' });

export const clockText = (instant: Date): string => kathmanduClock.format(instant);

export const formatInstant = (instant: Date): string => `${formatBs(dateOf(instant))}, ${formatTime(instant)}`;

export function instantAt(date: AdDate, time: string): Date | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  return new Date(`${date}T${time}:00+05:45`);
}
