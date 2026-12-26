import { cn } from 'cn';
import { toneBar, type Tone } from '@/shared/ui/tone';

export function Legend({ items }: { items: readonly { label: string; tone: Tone; shown?: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span aria-hidden="true" className={cn('size-3 rounded-[4px]', toneBar[item.tone])} />
          <span className="text-muted-foreground">{item.label}</span>
          {item.shown && <span className="tabular-nums">{item.shown}</span>}
        </li>
      ))}
    </ul>
  );
}
