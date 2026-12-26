import { bsMonth, formatBs, formatMonth, parseAdDate } from '@/shared/calendar';
import { formatMoney, paisa } from '@/shared/money';
import { Icon } from '@/shared/ui/icon';

type Values = Record<string, unknown>;

const shownFirst = 2;
const moneyKeys = /amount|salary|deduction|recovery|netPay|dues|advances|^due$|charged|waived/i;
const hiddenKeys = /^id$|Ids?$|hash|token|photo|createdAt|updatedAt|^kind$/i;
const monthKeys = /month$|^effectiveFrom$/i;

const names: Record<string, string> = {
  hundredths: 'Marks',
  dayPart: 'Attendance',
  payDecision: 'Pay',
  bsYear: 'School year',
  unpaidHalfDays: 'Unpaid half days',
};

const label = (key: string): string => {
  const words = names[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const monthText = (value: number): string => {
  try {
    return formatMonth(bsMonth(value));
  } catch {
    return String(value);
  }
};

function plain(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'empty';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'number') {
    if (key === 'hundredths') return String(value / 100);
    if (moneyKeys.test(key)) return formatMoney(paisa(value));
    return monthKeys.test(key) ? monthText(value) : String(value);
  }
  if (Array.isArray(value)) {
    return value.every((item) => typeof item === 'string') && value.length <= 8 ? value.map((item) => plain(key, item)).join(', ') : `${value.length} entries`;
  }
  if (typeof value === 'object') return `${Object.keys(value).length} values`;
  const text = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text) ? parseAdDate(text) : null;
  return date ? formatBs(date) : text.replace(/_/g, ' ');
}

const read = (text: string | null): Values => {
  const value: unknown = text ? JSON.parse(text) : null;
  if (Array.isArray(value)) return { entries: value };
  return value && typeof value === 'object' ? { ...value } : {};
};

export function changeLines(beforeText: string | null, afterText: string | null): string[] {
  const before = read(beforeText);
  const after = read(afterText);
  const source = afterText ? after : before;
  return Object.keys(source)
    .filter((key) => !hiddenKeys.test(key))
    .flatMap((key) => {
      const now = plain(key, source[key]);
      if (!afterText || !(key in before)) return now === 'empty' ? [] : [`${label(key)}: ${now}`];
      const was = plain(key, before[key]);
      return was === now ? [] : [`${label(key)}: ${was} → ${now}`];
    });
}

export function ChangeDetails({ before, after }: { before: string | null; after: string | null }) {
  const lines = changeLines(before, after);
  const rest = lines.slice(shownFirst);
  if (lines.length === 0) return null;
  return (
    <div className="grid max-w-[360px] gap-1 py-1 text-pretty text-muted-foreground">
      {lines.slice(0, shownFirst).map((line) => (
        <p key={line}>{line}</p>
      ))}
      {rest.length > 0 && (
        <details>
          <summary className="inline-flex cursor-pointer items-center gap-1 font-medium text-foreground">
            {rest.length} more
            <Icon name="expand" size="sm" />
          </summary>
          <div className="mt-1 grid gap-1">
            {rest.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
