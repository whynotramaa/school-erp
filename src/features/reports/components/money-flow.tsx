import { TinyBar } from '@/shared/charts/tiny-bar';
import { formatAmount, formatMoney } from '@/shared/money';
import { Card } from '@/shared/ui/card';
import { Icon, type IconName } from '@/shared/ui/icon';
import { toneWash } from '@/shared/ui/tone';

export type MoneyLine = { label: string; icon: IconName; amount: number };

export function MoneyFlow({ title, meaning, result, lines }: { title: string; meaning: string; result: number; lines: readonly MoneyLine[] }) {
  const used = lines.filter((line) => line.amount !== 0);
  const most = Math.max(...used.map((line) => Math.abs(line.amount)));
  const tone = result < 0 ? 'peach' : 'mint';
  return (
    <Card>
      <div className={`flex items-center gap-4 p-4 ${toneWash[tone]}`}>
        <Icon name="payroll" size="lg" />
        <div>
          <h3 className="text-sm text-muted-foreground">{title}</h3>
          <p className="text-xl font-medium">{formatMoney(Math.abs(result))}</p>
          <p className="text-sm text-muted-foreground">{meaning}</p>
        </div>
      </div>
      <ul className="divide-y">
        {used.map((line) => (
          <li key={line.label} className="flex items-center gap-3 px-4 py-3">
            <Icon name={line.icon} />
            <div className="flex-1">
              <p className="flex justify-between gap-4">
                <span>{line.label}</span>
                <span className="whitespace-nowrap tabular-nums">
                  {line.amount < 0 ? '−' : '+'} {formatAmount(Math.abs(line.amount))}
                </span>
              </p>
              <TinyBar value={Math.abs(line.amount)} max={most} tone={line.amount < 0 ? 'peach' : 'mint'} full />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
