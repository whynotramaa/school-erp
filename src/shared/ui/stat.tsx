import { cn } from 'cn';
import { Icon, type IconName } from './icon';
import { RollingNumber } from './rolling-number';
import { toneWash, type Tone } from './tone';

export function Stat({
  label,
  value,
  icon,
  tone,
  change,
}: {
  label: string;
  value: number | string;
  icon?: IconName;
  tone?: Tone;
  change?: { text: string; direction: 'up' | 'down'; good: boolean };
}) {
  const figure = (
    <>
      <small className={cn(tone && 'text-muted-foreground')}>
        {icon && !tone && <Icon name={icon} size="sm" />}
        {label}
      </small>
      <b>{typeof value === 'number' ? <RollingNumber value={value} digits={1} /> : value}</b>
      {change && (
        <span className={cn('delta', !change.good && 'dn')}>
          <Icon name="promote" className={cn(change.direction === 'down' && 'rotate-90')} />
          {change.text}
        </span>
      )}
    </>
  );
  if (!icon || !tone) return <div className="stat">{figure}</div>;
  return (
    <div className={cn('stat grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border-transparent', toneWash[tone])}>
      <Icon name={icon} size="lg" />
      <div className="grid gap-1">{figure}</div>
    </div>
  );
}
