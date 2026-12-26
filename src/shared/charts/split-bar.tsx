import { cn } from 'cn';
import { toneBar, type Tone } from '@/shared/ui/tone';
import { Legend } from './legend';

type Part = { label: string; value: number; tone: Tone; shown?: string };

export function SplitBar({ parts }: { parts: readonly Part[] }) {
  const filled = parts.filter((part) => part.value > 0);
  const whole = filled.reduce((total, part) => total + part.value, 0);
  const named = parts.map((part) => ({ ...part, shown: part.shown ?? part.value.toLocaleString('en-IN') }));
  return (
    <div className="grid gap-3">
      <div aria-hidden="true" className="flex gap-[2px]">
        {filled.map((part) => (
          <span
            key={part.label}
            data-tip={`${part.label}, ${Math.round((part.value / whole) * 100)}%`}
            className={cn('h-4 min-w-1 first:rounded-l-[4px] last:rounded-r-[4px]', toneBar[part.tone])}
            style={{ flexGrow: part.value, flexBasis: 0 }}
          />
        ))}
      </div>
      <Legend items={named} />
    </div>
  );
}
