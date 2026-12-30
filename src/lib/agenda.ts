import type { AgendaEvent, Repeat } from '@/ipc/types';
import { dateKey } from './calendar';
import type { CalendarEvent } from './ics';

const DAY = 86_400_000;
/** How far repeats are followed, around today. */
const PAST = 366 * DAY;
const FUTURE = 2 * 366 * DAY;

/** Midnight at the start of a `yyyy-mm-dd` day. */
export const dayOf = (key: string) => new Date(`${key}T00:00`);

/** Events added in Klanz, with a copy for every repeat. */
export function agendaEvents(entries: AgendaEvent[], now = Date.now()): CalendarEvent[] {
  return entries.flatMap((entry) =>
    daysOf(entry, now).map((day) => {
      const [hour = 0, minute = 0] = entry.time?.split(':').map(Number) ?? [];
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
      return {
        id: `${entry.id} ${dateKey(day)}`,
        entry: entry.id,
        title: entry.title,
        description: '',
        start: start.getTime(),
        end: entry.time
          ? start.getTime()
          : new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime(),
        allDay: !entry.time,
      };
    }),
  );
}

function daysOf({ date, repeat }: AgendaEvent, now: number): Date[] {
  const first = dayOf(date);
  if (Number.isNaN(first.getTime())) return [];
  if (repeat === 'never') return [first];
  const days: Date[] = [];
  for (let count = 0; ; count += 1) {
    const day = nth(first, repeat, count);
    if (day.getTime() > now + FUTURE) return days;
    if (day.getTime() >= now - PAST) days.push(day);
  }
}

function nth(first: Date, repeat: Exclude<Repeat, 'never'>, count: number): Date {
  const [year, month, day] = [first.getFullYear(), first.getMonth(), first.getDate()];
  if (repeat === 'weekly') return new Date(year, month, day + count * 7);
  const months = month + count * (repeat === 'monthly' ? 1 : 12);
  // The 31st falls on the last day of shorter months.
  const length = new Date(year, months + 1, 0).getDate();
  return new Date(year, months, Math.min(day, length));
}

/** When an event comes back, in words. */
export function describeRepeat(date: string, repeat: Repeat): string {
  const day = dayOf(date);
  switch (repeat) {
    case 'never':
      return 'Only on this day';
    case 'weekly':
      return `Every ${day.toLocaleDateString('en-US', { weekday: 'long' })}`;
    case 'monthly':
      return day.getDate() > 28
        ? `Every month on day ${day.getDate()}, or the last day`
        : `Every month on day ${day.getDate()}`;
    case 'yearly':
      return `Every year on ${day.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`;
  }
}
