import { cn } from 'cn';
import { toneBar, type Tone } from '@/shared/ui/tone';
import { Legend } from './legend';
import { roundTop } from './scale';

export type ColumnPoint = { key: string; tick: string; tip: string; values: readonly number[] };

export function Columns({
  label,
  series,
  points,
  format,
}: {
  label: string;
  series: readonly { label: string; tone: Tone }[];
  points: readonly ColumnPoint[];
  format: (value: number) => string;
}) {
  const top = roundTop(Math.max(...points.flatMap((point) => point.values)));
  return (
    <figure className="grid gap-4">
      <Legend items={series} />
      <div role="img" aria-label={label} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-xs text-muted-foreground tabular-nums">
        <div className="flex h-[160px] flex-col justify-between text-right leading-none">
          {[top, top / 2, 0].map((value) => (
            <span key={value} className="h-0 -translate-y-[6px]">
              {format(value)}
            </span>
          ))}
        </div>
        <div className="relative flex h-[160px] border-b">
          <span className="absolute inset-x-0 top-0 border-t" />
          <span className="absolute inset-x-0 top-1/2 border-t" />
          {points.map((point) => (
            <div key={point.key} data-tip={point.tip} className="relative flex flex-1 items-end justify-center gap-[2px] px-px hover:bg-secondary">
              {point.values.map((value, index) => (
                <span
                  key={series[index]?.label}
                  className={cn('max-w-3 flex-1 rounded-t-[4px]', series[index] && toneBar[series[index].tone])}
                  style={{ height: `${(Math.max(0, value) / top) * 100}%` }}
                />
              ))}
            </div>
          ))}
        </div>
        <span />
        <div className="flex pt-2">
          {points.map((point) => (
            <span key={point.key} className="flex flex-1 justify-center whitespace-nowrap">
              {point.tick}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}
