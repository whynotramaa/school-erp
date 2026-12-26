import { cn } from 'cn';
import { toneBar, toneWash, type Tone } from '@/shared/ui/tone';

export function TinyBar({ value, max, tone, full = false }: { value: number; max: number; tone: Tone; full?: boolean }) {
  const share = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <span aria-hidden="true" className={cn('mt-2 block h-2 rounded-r-[4px]', !full && 'max-w-[240px]', toneWash[tone])}>
      <span className={cn('block h-full rounded-r-[4px]', toneBar[tone])} style={{ width: `${share}%` }} />
    </span>
  );
}
