import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useAllEvents } from '@/hooks/useCalendar';
import { useTextEntry } from '@/hooks/useTextEntry';
import { dateKey, eventDays, monthDays } from '@/lib/calendar';
import { cx } from '@/lib/cx';
import type { CalendarEvent } from '@/lib/ics';
import { hijriDate } from '@/lib/prayer';
import { updateSettings, useSettings } from '@/settings/store';
import { Orb, Pill } from './parts';

const MONDAY = 1;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function AgendaMonth({ today }: { today: Date }) {
  const events = useAllEvents();
  const hijri = useSettings((settings) => settings.calendar.hijri);
  const [selected, setSelected] = useState(today);
  const [shown, setShown] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const busy = new Set(events.flatMap(eventDays));

  const move = (months: number) => {
    const next = new Date(shown.year, shown.month + months, 1);
    setShown({ year: next.getFullYear(), month: next.getMonth() });
  };
  const select = (date: Date) => {
    setSelected(date);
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
          return (
            <button
              key={key}
              type="button"
              aria-pressed={key === dateKey(selected)}
              className={cx(
                'relative mx-auto grid size-6.5 place-items-center rounded-lg transition-colors',
                isToday ? 'bg-accent' : 'hover:bg-white/15',
                key === dateKey(selected) && 'ring-1 ring-white/70',
                date.getMonth() !== shown.month && 'opacity-35',
                date.getDay() === 0 && !isToday && 'text-red-400',
              )}
              onClick={() => select(date)}
            >
              {date.getDate()}
              {busy.has(key) && (
                <span className="absolute bottom-0.5 size-1 rounded-full bg-amber-300" />
              )}
            </button>
          );
        })}
      </div>
      {hijri && <p className="mt-1 text-center text-[10px] text-white/50">{hijriDate(selected)}</p>}
      <DayEvents date={selected} events={events} />
    </section>
  );
}

function DayEvents({ date, events }: { date: Date; events: CalendarEvent[] }) {
  const own = useSettings((settings) => settings.agenda.events);
  const [title, setTitle] = useState('');
  const entry = useTextEntry();
  const key = dateKey(date);
  const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const set = (next: typeof own) => updateSettings({ agenda: { events: next } });

  return (
    <div className="mt-1.5 flex min-h-0 flex-1 flex-col border-t border-white/12 pt-1.5">
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {events
          .filter((event) => eventDays(event).includes(key))
          .map((event) => (
            <li key={event.id} className="flex items-center gap-1.5 py-0.5 text-[11px]">
              <span className="size-1.5 shrink-0 rounded-full bg-amber-300" />
              <span className="min-w-0 flex-1 truncate" title={event.title}>
                {event.title}
              </span>
              {!event.allDay && (
                <span className="text-white/50 tabular-nums">
                  {new Date(event.start).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
              {own.some(({ id }) => id === event.id) && (
                <button
                  type="button"
                  aria-label={`Remove ${event.title}`}
                  className="rounded p-0.5 text-white/50 hover:text-white"
                  onClick={() => set(own.filter(({ id }) => id !== event.id))}
                >
                  <X className="size-3" />
                </button>
              )}
            </li>
          ))}
      </ul>
      <form
        className="flex gap-1.5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) return;
          set([...own, { id: crypto.randomUUID(), date: key, title: title.trim() }]);
          setTitle('');
        }}
      >
        <input
          {...entry}
          aria-label="New event"
          placeholder={`Add event (${label})…`}
          className="min-w-0 flex-1 rounded-lg bg-black/25 px-2 py-1 text-[11px] outline-none placeholder:text-white/40"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <button
          type="submit"
          aria-label="Add event"
          className="grid size-6 place-items-center rounded-lg bg-accent/70 hover:bg-accent"
        >
          <Plus className="size-3" />
        </button>
      </form>
    </div>
  );
}
