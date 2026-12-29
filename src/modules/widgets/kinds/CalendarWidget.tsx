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
