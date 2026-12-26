import { cn } from 'cn';
import { datesBetween, formatBs, monthEnd, monthStart, toBs, weekdayName, weekdayOf, type AdDate, type BsMonth } from '@/shared/calendar';
import { Legend } from './legend';

type Status = 'present' | 'absent';

const names: Record<Status, string> = { present: 'Present', absent: 'Absent' };
const looks: Record<Status, string> = { present: 'bg-sky-wash', absent: 'bg-rose text-tone-ink font-medium' };
const weekdays = [0, 1, 2, 3, 4, 5, 6];

export function MonthGrid({ month, days }: { month: BsMonth; days: readonly { date: AdDate; status: Status }[] }) {
  const dates = datesBetween(monthStart(month), monthEnd(month));
  const statuses = new Map(days.map((day) => [day.date, day.status]));
  const count = (status: Status) => String(days.filter((day) => day.status === status).length);
  return (
    <div className="grid gap-4">
      <Legend
        items={[
          { label: 'Present', tone: 'sky', shown: count('present') },
          { label: 'Absent', tone: 'rose', shown: count('absent') },
        ]}
      />
      <div className="grid max-w-[560px] grid-cols-7 gap-1 text-center text-sm tabular-nums">
        {weekdays.map((weekday) => (
          <span key={weekday} aria-hidden="true" className="text-xs text-muted-foreground">
            {weekdayName(weekday).slice(0, 3)}
          </span>
        ))}
        {dates.map((date, index) => {
          const status = statuses.get(date);
          return (
            <span
              key={date}
              data-tip={`${formatBs(date)}, ${status ? names[status] : 'not taken'}`}
              style={index === 0 ? { gridColumnStart: weekdayOf(date) + 1 } : undefined}
              className={cn('grid h-12 place-items-center rounded-sm', status ? looks[status] : 'text-faint')}
            >
              {toBs(date).day}
              {status && <span className="sr-only">{names[status]}</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function DayStrip({ days }: { days: readonly { date: AdDate; status: Status }[] }) {
  return (
    <span aria-hidden="true" className="flex flex-wrap justify-end gap-[2px]">
      {days.map((day) => (
        <span
          key={day.date}
          data-tip={`${formatBs(day.date)}, ${names[day.status]}`}
          className={cn('h-4 w-2 rounded-[2px]', day.status === 'present' ? 'bg-sky' : 'bg-rose')}
        />
      ))}
    </span>
  );
}
