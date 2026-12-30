import type { AgendaEvent, Repeat } from '@/ipc/types';
import { dateKey } from '@/lib/calendar';

export interface EventDraft {
  event: Omit<AgendaEvent, 'id'>;
  /** Whether it can hardly be a search for a file. */
  certain: boolean;
}

/** Sunday first, as in `Date`. */
const WEEKDAYS = [
  'sunday|minggu|ahad',
  'monday|senin',
  'tuesday|selasa',
  'wednesday|rabu',
  'thursday|kamis',
  "friday|jumat|jum'at",
  'saturday|sabtu',
];
const MONTHS = [
  'january|januari|jan',
  'february|februari|feb',
  'march|maret|mar',
  'april|apr',
  'may|mei',
  'june|juni|jun',
  'july|juli|jul',
  'august|agustus|aug|agu|ags',
  'september|sept|sep',
  'october|oktober|oct|okt',
  'november|nov',
  'december|desember|dec|des',
];
const EVERY = '(?:every|each|setiap|tiap)';
const REPEATS: [string, Repeat][] = [
  [`${EVERY} (?:week|minggu)|weekly|mingguan`, 'weekly'],
  [`${EVERY} (?:month|bulan)|monthly|bulanan`, 'monthly'],
  [`${EVERY} (?:year|tahun)|yearly|tahunan`, 'yearly'],
];
const PARTS_OF_DAY = 'pagi|siang|sore|malam|am|pm';

/** Reads `meeting tomorrow at 9` or `ultah Budi 12 maret tiap tahun`. */
export function readEvent(text: string, now: Date): EventDraft | null {
  let rest = ` ${text.trim()} `;
  /** Finds words, and leaves the rest for the title. */
  const take = (pattern: string): string[] | null => {
    const match = new RegExp(`(?<=\\s)(?:${pattern})(?=[\\s,])`, 'i').exec(rest);
    if (!match) return null;
    rest = `${rest.slice(0, match.index)} ${rest.slice(match.index + match[0].length)}`;
    return match.map((part) => part ?? '');
  };

  const asked = /^ (?:(?:add|new|tambah|buat) )?(?:event|acara|remind me(?: to)?|ingatkan) /i.exec(
    rest,
  );
  if (asked) rest = ` ${rest.slice(asked[0].length)}`;
  // Not offered, and "every day" must not end up in a title.
  if (take(`${EVERY} (?:day|hari)|daily|harian`)) return null;

  let repeat = REPEATS.find(([pattern]) => take(pattern))?.[1] ?? 'never';
  const day = takeDay(take, now);
  const time = takeTime(take);
  if (time === undefined) return null;
  if (!day && time === null && repeat === 'never') return null;
  if (day?.weekly) repeat = 'weekly';

  const title = rest
    .replace(/\s+/g, ' ')
    .replace(/^[\s,]+|[\s,]+$/g, '')
    .replace(/\s(?:on|at|pada|di hari|hari|tanggal|tgl)$/i, '');
  if (!title) return null;

  let date = day?.date ?? startOfDay(now);
  // "At 9" in the evening is about tomorrow.
  const isOver = time !== null && dateKey(date) === dateKey(now) && time <= clock(now);
  if (isOver && !day) date = addDays(date, 1);
  if (isOver && day?.weekday) date = addDays(date, 7);
  return {
    event: { date: dateKey(date), title, time, repeat },
    certain: !!asked || time !== null,
  };
}

type Take = (pattern: string) => string[] | null;

interface Day {
  date: Date;
  weekday?: boolean;
  weekly?: boolean;
}

function takeDay(take: Take, now: Date): Day | null {
  const today = startOfDay(now);
  if (take('day after tomorrow|besok lusa|lusa')) return { date: addDays(today, 2) };
  if (take('tomorrow|besok|bsk')) return { date: addDays(today, 1) };
  if (take('today|hari ini|tonight|nanti malam')) return { date: today };
  if (take('next week|minggu depan')) return { date: addDays(today, 7) };

  const iso = take('(?:on )?(\\d{4})-(\\d\\d?)-(\\d\\d?)');
  if (iso) return dated(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));

  const on = '(?:(?:on|pada|tanggal|tgl) )?';
  const month = `(${MONTHS.join('|')})`;
  const named = take(`${on}(\\d\\d?) ${month}(?: (\\d{4}))?`);
  if (named) return upcoming(Number(named[1]), monthOf(named[2]), named[3], today);
  const american = take(`${on}${month} (\\d\\d?)(?:,? (\\d{4}))?`);
  if (american) return upcoming(Number(american[2]), monthOf(american[1]), american[3], today);
  const numeric = take(`${on}(\\d\\d?)/(\\d\\d?)(?:/(\\d{4}))?`);
  if (numeric) return upcoming(Number(numeric[1]), Number(numeric[2]) - 1, numeric[3], today);

  const number = take('(?:tanggal|tgl) (\\d\\d?)');
  if (number) {
    // Months without a 31st are passed over.
    for (let ahead = 0; ahead < 3; ahead += 1) {
      const found = dated(today.getFullYear(), today.getMonth() + ahead, Number(number[1]));
      if (found && found.date >= today) return found;
    }
    return null;
  }

  for (const [index, names] of WEEKDAYS.entries()) {
    const found = take(`(?:(${EVERY}|on|next|hari|pada hari) )?(?:hari )?(?:${names})(?: depan)?`);
    if (!found) continue;
    const date = addDays(today, (index - today.getDay() + 7) % 7);
    return { date, weekday: true, weekly: new RegExp(`^${EVERY}$`, 'i').test(found[1] ?? '') };
  }
  return null;
}

const monthOf = (name = '') =>
  MONTHS.findIndex((names) => names.split('|').includes(name.toLowerCase()));

/** This year's date, or next year's once it is over. */
function upcoming(day: number, month: number, year: string | undefined, today: Date): Day | null {
  if (year) return dated(Number(year), month, day);
  // Long enough to find the next 29 February.
  for (let ahead = 0; ahead <= 8; ahead += 1) {
    const found = dated(today.getFullYear() + ahead, month, day);
    if (found && found.date >= today) return found;
  }
  return null;
}

/** `null` for days that do not exist. Months may run into the next year. */
function dated(year: number, month: number, day: number): Day | null {
  const date = new Date(year, month, day);
  return date.getDate() === day && day > 0 ? { date } : null;
}

/** `hh:mm`, `null` without a time and `undefined` if there is no such time. */
function takeTime(take: Take): string | null | undefined {
  const found =
    take(`(?:at|jam|pukul|jm) (\\d\\d?)(?:[:.](\\d\\d))? ?(${PARTS_OF_DAY})?`) ??
    take(`(\\d\\d?)(?:[:.](\\d\\d))? ?(am|pm)`) ??
    take(`(\\d\\d?):(\\d\\d)(?: (${PARTS_OF_DAY}))?`);
  if (!found) return null;
  const [, digits = '', minutes = ''] = found;
  let hour = Number(digits);
  const part = found[3]?.toLowerCase();
  if (part === 'am' || part === 'pagi') {
    hour %= part === 'am' || hour === 12 ? 12 : 24;
  } else if (part === 'malam') {
    // Midnight is "12 malam", and the hours after it are said as "pagi".
    hour = hour === 12 ? 0 : hour >= 5 && hour < 12 ? hour + 12 : hour;
  } else if (part === 'siang') {
    if (hour < 6) hour += 12;
  } else if (part ? hour < 12 : hour >= 1 && hour <= 5 && !digits.startsWith('0')) {
    // "At 3" without more is about the afternoon.
    hour += 12;
  }
  if (hour > 23 || Number(minutes) > 59) return undefined;
  return `${pad(hour)}:${pad(Number(minutes))}`;
}

const pad = (value: number) => String(value).padStart(2, '0');
const clock = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
