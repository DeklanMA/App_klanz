import { CalendarCheck } from 'lucide-react';
import { useAllEvents } from '@/hooks/useCalendar';
import { useNow } from '@/hooks/useNow';
import { cx } from '@/lib/cx';
import { HOLIDAY_DOT } from '@/ui/HolidayBadge';
import { WidgetMessage } from './WidgetMessage';

/** More would not fit even the largest widget. */
const MAX_EVENTS = 12;

/** What comes next, from the calendars and the user's own events. */
export function AgendaWidget() {
  const events = useAllEvents();
  const now = useNow('minute');
  const next = events
    .filter(({ start, end }) => Math.max(end, start + 1) > now.getTime())
    .slice(0, MAX_EVENTS);
  if (next.length === 0) return <WidgetMessage icon={CalendarCheck}>Nothing planned</WidgetMessage>;
  return (
    <div className="flex h-full flex-col p-4">
      <h2 className="mb-2 text-xs font-semibold text-accent">Up next</h2>
      <ul className="min-h-0 flex-1 space-y-1.5 overflow-hidden text-xs">
        {next.map(({ id, title, start, allDay, holiday }) => {
          const date = new Date(start);
          return (
            <li key={id} className="flex items-center gap-2">
              <span
                className={cx(
                  'size-1.5 shrink-0 rounded-full',
                  holiday ? HOLIDAY_DOT[holiday.kind] : 'bg-accent',
                )}
              />
              <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
              <span className="shrink-0 text-muted tabular-nums">
                {date.toLocaleDateString([], { day: 'numeric', month: 'short' })}
                {!allDay &&
                  `, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
