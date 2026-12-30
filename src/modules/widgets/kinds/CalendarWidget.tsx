import { useNow } from '@/hooks/useNow';
import { cx } from '@/lib/cx';
import { firstDayOfWeek, monthGrid } from './calendar';

const FIRST_DAY = firstDayOfWeek();

/** 4 January 1970 was a Sunday. */
const WEEKDAYS = Array.from({ length: 7 }, (_, index) =>
  new Date(1970, 0, 4 + FIRST_DAY + index).toLocaleDateString([], { weekday: 'narrow' }),
);

export function CalendarWidget() {
  const now = useNow('minute');
  const weeks = monthGrid(now.getFullYear(), now.getMonth(), FIRST_DAY);
  return (
    <div className="flex h-full flex-col p-[7cqmin] text-[max(9px,6.5cqmin)]">
      <h2 className="mb-1 px-1 font-semibold text-accent">
        {now.toLocaleDateString([], { month: 'long', year: 'numeric' })}
      </h2>
      <div className="grid flex-1 auto-rows-fr grid-cols-7 place-items-center tabular-nums">
        {WEEKDAYS.map((day, index) => (
          <span key={index} className="text-muted">
            {day}
          </span>
        ))}
        {weeks.flat().map((day, index) => (
          <span
            key={index}
            className={cx(
              'grid aspect-square h-full max-h-[1.9em] place-items-center rounded-full',
              day === now.getDate() && 'bg-accent font-semibold text-on-accent',
            )}
          >
            {day}
          </span>
        ))}
      </div>
    </div>
  );
}

/** A leaf of a tear-off calendar. */
export function DayWidget() {
  const now = useNow('minute');
  return (
    <div className="flex h-full flex-col items-center text-center">
      <p className="w-full bg-accent py-[3.5cqmin] text-[max(10px,9cqmin)] font-semibold text-on-accent">
        {now.toLocaleDateString([], { weekday: 'long' })}
      </p>
      <p className="flex flex-1 items-center font-display text-[46cqmin] leading-none font-bold tabular-nums">
        {now.getDate()}
      </p>
      <p className="pb-[7cqmin] text-[max(10px,8.5cqmin)] text-muted">
        {now.toLocaleDateString([], { month: 'long', year: 'numeric' })}
      </p>
    </div>
  );
}

export function WeekWidget() {
  const now = useNow('minute');
  const start = now.getDate() - ((now.getDay() - FIRST_DAY + 7) % 7);
  return (
    <div className="flex h-full flex-col justify-center gap-[7cqh] px-[4cqw]">
      <h2 className="px-1 text-[max(10px,min(4.4cqw,13cqh))] font-semibold text-accent">
        {now.toLocaleDateString([], { month: 'long', year: 'numeric' })}
      </h2>
      <ol className="grid grid-cols-7 text-center tabular-nums">
        {WEEKDAYS.map((name, index) => {
          const day = new Date(now.getFullYear(), now.getMonth(), start + index);
          const isToday = day.getDate() === now.getDate();
          return (
            <li
              key={index}
              className={cx(
                'rounded-xl py-[5cqh]',
                isToday && 'bg-accent font-semibold text-on-accent',
              )}
            >
              <span
                className={cx('block text-[max(9px,min(3.4cqw,10cqh))]', !isToday && 'text-muted')}
              >
                {name}
              </span>
              <span className="text-[min(5.6cqw,18cqh)]">{day.getDate()}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
