import { eventDays } from './calendar';
import type { CalendarEvent } from './ics';

/** `observance` is a day worth knowing about on which people still work. */
export type HolidayKind = 'public' | 'joint' | 'observance';

export interface Holiday {
  kind: HolidayKind;
  label: string;
}

const LABELS: Record<HolidayKind, string> = {
  public: 'Public holiday',
  joint: 'Joint leave',
  observance: 'Not a day off',
};

/** Indonesian calendars tell these apart, and people know them by these names. */
const INDONESIAN: Record<HolidayKind, string> = {
  public: 'Tanggal merah',
  joint: 'Cuti bersama',
  observance: 'Bukan libur',
};

/** What kind of holiday an event is, if it is from one of Google's holiday calendars. */
export function holidayOf(
  url: string,
  { title, description }: Pick<CalendarEvent, 'title' | 'description'>,
): Holiday | undefined {
  if (!/(#|%23)holiday(@|%40)/i.test(url)) return undefined;
  const kind = /^(cuti bersama|joint holiday)/i.test(title)
    ? 'joint'
    : // In every language, only these explain how to hide them in Google Calendar.
      description.includes('Google')
      ? 'observance'
      : 'public';
  return { kind, label: (/indonesian/i.test(url) ? INDONESIAN : LABELS)[kind] };
}

const RANK: HolidayKind[] = ['public', 'joint', 'observance'];

/** The most important kind of holiday on each day, by `dateKey`. */
export function holidayDays(events: CalendarEvent[]): Map<string, HolidayKind> {
  const days = new Map<string, HolidayKind>();
  for (const event of events) {
    if (!event.holiday) continue;
    const { kind } = event.holiday;
    for (const key of eventDays(event)) {
      const known = days.get(key);
      if (!known || RANK.indexOf(kind) < RANK.indexOf(known)) days.set(key, kind);
    }
  }
  return days;
}
