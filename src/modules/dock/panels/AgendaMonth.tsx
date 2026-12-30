import { ChevronLeft, ChevronRight, Plus, Repeat } from 'lucide-react';
import { useState } from 'react';
import { useAllEvents } from '@/hooks/useCalendar';
import { dateKey, eventDays, monthDays } from '@/lib/calendar';
import { cx } from '@/lib/cx';
import { holidayDays } from '@/lib/holidays';
import type { CalendarEvent } from '@/lib/ics';
import type { AgendaEvent } from '@/ipc/types';
import { hijriDate } from '@/lib/prayer';
import { useSettings } from '@/settings/store';
import { HOLIDAY_DOT, HOLIDAY_TEXT, HolidayBadge } from '@/ui/HolidayBadge';
import { Orb, Pill } from './parts';

const MONDAY = 1;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface Props {
  today: Date;
  selected: Date;
  onSelect: (date: Date) => void;
  onAdd: () => void;
  onEdit: (entry: AgendaEvent) => void;
}

export function AgendaMonth({ today, selected, onSelect, onAdd, onEdit }: Props) {
  const events = useAllEvents();
  const hijri = useSettings((settings) => settings.calendar.hijri);
  const [shown, setShown] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const holidays = holidayDays(events);
  const titles = new Map<string, string[]>();
  for (const event of events) {
    for (const key of eventDays(event)) {
      const name = event.holiday ? `${event.title} (${event.holiday.label})` : event.title;
      titles.set(key, [...(titles.get(key) ?? []), name]);
    }
  }

  const move = (months: number) => {
    const next = new Date(shown.year, shown.month + months, 1);
    setShown({ year: next.getFullYear(), month: next.getMonth() });
  };
  const select = (date: Date) => {
    onSelect(date);
    setShown({ year: date.getFullYear(), month: date.getMonth() });
  };

  return (
    <section
      className="glass-card flex flex-col p-2.5"
      onWheel={(event) => event.deltaY !== 0 && move(Math.sign(event.deltaY))}
    >
      <header className="mb-1.5 flex items-center gap-1">
        <h3 className="min-w-0 flex-1 truncate text-xs font-bold">
          {new Date(shown.year, shown.month).toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric',
          })}
        </h3>
        <Orb label="Previous month" className="size-5.5!" onClick={() => move(-1)}>
          <ChevronLeft className="size-3" />
        </Orb>
        <Pill onClick={() => select(today)}>Today</Pill>
        <Orb label="Next month" className="size-5.5!" onClick={() => move(1)}>
          <ChevronRight className="size-3" />
        </Orb>
      </header>
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold">
        {WEEKDAYS.map((name) => (
          <span
            key={name}
            className={cx('py-1 text-[9px]', name === 'Sun' ? 'text-red-400' : 'text-white/50')}
          >
            {name}
          </span>
        ))}
        {monthDays(shown.year, shown.month, MONDAY).map((date) => {
          const key = dateKey(date);
          const isToday = key === dateKey(today);
          const holiday = holidays.get(key);
          return (
            <button
              key={key}
              type="button"
              title={titles.get(key)?.join('\n')}
              aria-pressed={key === dateKey(selected)}
              className={cx(
                'relative mx-auto grid size-6.5 place-items-center rounded-lg transition-colors',
                isToday ? 'bg-accent' : 'hover:bg-white/15',
                key === dateKey(selected) && 'ring-1 ring-white/70',
                date.getMonth() !== shown.month && 'opacity-35',
                !isToday && holiday && HOLIDAY_TEXT[holiday],
                !isToday && date.getDay() === 0 && 'text-red-400!',
              )}
              onClick={() => select(date)}
            >
              {date.getDate()}
              {titles.has(key) && (
                <span
                  className={cx(
                    'absolute bottom-0.5 size-1 rounded-full',
                    holiday ? HOLIDAY_DOT[holiday] : 'bg-amber-300',
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
      {hijri && <p className="mt-1 text-center text-[10px] text-white/50">{hijriDate(selected)}</p>}
      <DayEvents date={selected} month={shown} events={events} onAdd={onAdd} onEdit={onEdit} />
    </section>
  );
}

interface DayEventsProps {
  date: Date;
  month: { year: number; month: number };
  events: CalendarEvent[];
  onAdd: () => void;
  onEdit: (entry: AgendaEvent) => void;
}

/** What is on a day or, if nothing is, the holidays of the month. */
function DayEvents({ date, month, events, onAdd, onEdit }: DayEventsProps) {
  const own = useSettings((settings) => settings.agenda.events);
  const key = dateKey(date);
  const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const onDay = events.filter((event) => eventDays(event).includes(key));
  const inMonth = events.filter(({ holiday, start }) => {
    const day = new Date(start);
    return holiday && day.getFullYear() === month.year && day.getMonth() === month.month;
  });
  const isEmpty = onDay.length === 0;

  return (
    <div className="mt-1.5 flex min-h-0 flex-1 flex-col border-t border-white/12 pt-1.5">
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {(isEmpty ? inMonth : onDay).map((event) => {
          const entry = own.find(({ id }) => id === event.entry);
          return (
            <li key={event.id} className="flex items-center gap-1.5 py-0.5 text-[11px]">
              {isEmpty ? (
                <span className="w-4 shrink-0 text-center font-bold text-white/60 tabular-nums">
                  {new Date(event.start).getDate()}
                </span>
              ) : (
                <span
                  className={cx(
                    'size-1.5 shrink-0 rounded-full',
                    event.holiday ? HOLIDAY_DOT[event.holiday.kind] : 'bg-amber-300',
                  )}
                />
              )}
              {entry ? (
                <button
                  type="button"
                  title={`Edit ${event.title}`}
                  className="-mx-1 flex min-w-0 flex-1 items-center gap-1 rounded px-1 text-left hover:bg-white/12"
                  onClick={() => onEdit(entry)}
                >
                  <span className="truncate">{event.title}</span>
                  {entry.repeat !== 'never' && (
                    <Repeat className="size-2.5 shrink-0 text-white/50" />
                  )}
                </button>
              ) : (
                <span
                  className={cx('min-w-0 flex-1', isEmpty ? 'truncate' : 'line-clamp-2')}
                  title={event.title}
                >
                  {event.title}
                </span>
              )}
              {event.holiday && <HolidayBadge {...event.holiday} />}
              {!event.allDay && (
                <span className="text-white/50 tabular-nums">
                  {new Date(event.start).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className="mt-1 flex items-center justify-center gap-1 rounded-lg bg-accent/70 py-1 text-[11px] font-semibold transition-colors hover:bg-accent"
        onClick={onAdd}
      >
        <Plus className="size-3" />
        Add event ({label})
      </button>
    </div>
  );
}
