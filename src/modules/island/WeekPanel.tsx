import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useMetricsStore } from '@/hooks/useMetrics';
import { useClock } from '@/hooks/useClock';
import { useNow } from '@/hooks/useNow';
import { cx } from '@/lib/cx';
import { dateKey } from '@/lib/calendar';
import { holidayDays } from '@/lib/holidays';
import type { CalendarEvent } from '@/lib/ics';
import { hijriDate } from '@/lib/prayer';
import { useSettings } from '@/settings/store';
import { HOLIDAY_TEXT, HolidayBadge } from '@/ui/HolidayBadge';

const DAYS = 5;

/** The days ahead, and how busy the computer is. */
export function WeekPanel({ showStats, events }: { showStats: boolean; events: CalendarEvent[] }) {
  const { hijri, upNext } = useSettings((settings) => settings.calendar);
  const now = useNow('minute');
  const [offset, setOffset] = useState(0);
  const holidays = holidayDays(events);
  const days = Array.from(
    { length: DAYS },
    (_, index) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset + index),
  );
  return (
    <section className="flex h-full flex-col" aria-label="Calendar">
      <header className="mb-2 flex items-center justify-between">
        <button
          type="button"
          title="Back to today"
          className="text-xs font-bold tracking-wide text-[#ff5f57] uppercase"
          onClick={() => setOffset(0)}
        >
          {days[0]?.toLocaleDateString([], {
            month: 'short',
            year: offset ? 'numeric' : undefined,
          })}
        </button>
        <span className="flex gap-1">
          <Step label="Earlier" onClick={() => setOffset(offset - DAYS)} icon={ChevronLeft} />
          <Step label="Later" onClick={() => setOffset(offset + DAYS)} icon={ChevronRight} />
        </span>
      </header>
      <ol className="grid grid-cols-5">
        {days.map((day) => {
          const isToday = day.toDateString() === now.toDateString();
          const holiday = holidays.get(dateKey(day));
          return (
            <li
              key={day.getTime()}
              aria-current={isToday ? 'date' : undefined}
              className={cx('rounded-xl py-1.5 text-center', isToday && 'bg-white/15')}
            >
              <span className="block text-[10px] font-semibold text-white/45 uppercase">
                {day.toLocaleDateString([], { weekday: 'short' }).slice(0, 2)}
              </span>
              <span className={cx('font-bold tabular-nums', holiday && HOLIDAY_TEXT[holiday])}>
                {day.getDate()}
              </span>
            </li>
          );
        })}
      </ol>
      {hijri && <p className="mt-1 text-center text-[10px] text-white/50">{hijriDate(now)}</p>}
      {upNext && <UpNext events={events} />}
      {showStats && <Stats />}
    </section>
  );
}

function UpNext({ events }: { events: CalendarEvent[] }) {
  const { now } = useClock();
  const event = events.find(({ end, start }) => Math.max(end, start + 1) > now.getTime());
  if (!event) return null;
  const start = new Date(event.start);
  const today = start.toDateString() === now.toDateString();
  return (
    <p className="mt-1.5 flex items-center gap-2 rounded-lg bg-white/6 px-2 py-1 text-[11px]">
      <span className="h-3.5 w-0.75 shrink-0 rounded-full bg-accent" />
      <span className="min-w-0 flex-1 truncate font-semibold">{event.title}</span>
      {event.holiday && <HolidayBadge {...event.holiday} />}
      <span className="shrink-0 text-white/50">
        {event.allDay || !today
          ? today
            ? 'Today'
            : start.toLocaleDateString([], { day: 'numeric', month: 'short' })
          : start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
    </p>
  );
}

function Step(props: { label: string; onClick: () => void; icon: typeof ChevronLeft }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      className="grid size-5 place-items-center rounded-full text-white/60 hover:bg-white/15"
      onClick={props.onClick}
    >
      <props.icon className="size-3.5" />
    </button>
  );
}

function Stats() {
  const metrics = useMetricsStore((state) => state.latest);
  const memory = metrics?.memory.total ? metrics.memory.used / metrics.memory.total : 0;
  return (
    <div className="mt-auto space-y-1.5">
      <Meter label="CPU" percent={metrics?.cpu ?? 0} />
      <Meter label="RAM" percent={memory * 100} />
    </div>
  );
}

function Meter({ label, percent }: { label: string; percent: number }) {
  return (
    <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
      <span className="w-7 text-white/50">{label}</span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
        <span
          className="block h-full rounded-full bg-accent transition-[width] duration-700"
          style={{ width: `${percent}%` }}
        />
      </span>
      <span className="w-8 text-right">{Math.round(percent)}%</span>
    </div>
  );
}
