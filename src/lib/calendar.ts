import type { CalendarEvent } from './ics';

const DAY_COUNT = 42;

/** Six weeks of days around a month, including those of its neighbours. */
export function monthDays(year: number, month: number, firstDay: number): Date[] {
  const offset = (new Date(year, month, 1).getDay() - firstDay + 7) % 7;
  return Array.from({ length: DAY_COUNT }, (_, index) => new Date(year, month, 1 - offset + index));
}

/** `yyyy-mm-dd` in local time, unlike `toISOString`. */
export function dateKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** More would be a mistake in the calendar. */
const MAX_EVENT_DAYS = 60;

/** Keys of all days an event touches. */
export function eventDays({ start, end }: Pick<CalendarEvent, 'start' | 'end'>): string[] {
  const days: string[] = [];
  const date = new Date(start);
  date.setHours(0, 0, 0, 0);
  do {
    days.push(dateKey(date));
    date.setDate(date.getDate() + 1);
  } while (date.getTime() < end && days.length < MAX_EVENT_DAYS);
  return days;
}
