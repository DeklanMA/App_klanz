/** Reads iCalendar files (RFC 5545), as far as shared calendars use it. */

import type { Holiday } from './holidays';

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  /** Unix time in milliseconds. */
  start: number;
  end: number;
  allDay: boolean;
  /** Set for events of a holiday calendar. */
  holiday?: Holiday;
  /** For events added in Klanz, the id of the entry behind it. */
  entry?: string;
}

const DAY = 86_400_000;
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
/** Decades of a daily event; more would only be a mistake. */
const MAX_REPEATS = 20_000;

/**
 * A date on a wall clock somewhere, held as if that clock showed UTC. This
 * keeps repeats at the same time of day when daylight saving changes.
 */
interface WallTime {
  wall: number;
  /** An IANA name, or `null` for wherever this computer is. */
  zone: string | null;
  allDay: boolean;
}

interface Property {
  parameters: Record<string, string>;
  value: string;
}

type Component = Map<string, Property[]>;

/** All events that overlap the given range, repeats included, in order. */
export function parseCalendar(text: string, from: number, to: number): CalendarEvent[] {
  const components = readEvents(text);
  const moved = new Set(
    components.flatMap((component) => {
      const original = first(component, 'RECURRENCE-ID');
      return original ? [`${first(component, 'UID')?.value} ${instantOf(original)}`] : [];
    }),
  );
  return components
    .flatMap((component) => occurrences(component, from, to, moved))
    .sort((a, b) => a.start - b.start);
}

function readEvents(text: string): Component[] {
  // Long lines continue on the next one, after a space.
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const events: Component[] = [];
  let current: Component | null = null;
  let nested = 0;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      current = new Map();
      nested = 0;
    } else if (line === 'END:VEVENT') {
      if (current) events.push(current);
      current = null;
    } else if (current) {
      // Alarms inside an event have properties of the same names.
      if (line.startsWith('BEGIN:')) nested += 1;
      else if (line.startsWith('END:')) nested -= 1;
      else if (nested === 0) {
        const property = readProperty(line);
        if (property) current.set(property.name, [...(current.get(property.name) ?? []), property]);
      }
    }
  }
  return events;
}

function readProperty(line: string): (Property & { name: string }) | null {
  const match = /^([\w-]+)((?:;[\w-]+=(?:"[^"]*"|[^:;"]*))*):(.*)$/.exec(line);
  if (!match) return null;
  const [, name = '', rest = '', value = ''] = match;
  const parameters: Record<string, string> = {};
  for (const [, key = '', text = ''] of rest.matchAll(/;([\w-]+)=("[^"]*"|[^;]*)/g)) {
    parameters[key.toUpperCase()] = text.replace(/"/g, '');
  }
  return { name: name.toUpperCase(), parameters, value };
}

const first = (component: Component, name: string) => component.get(name)?.[0];

function occurrences(
  component: Component,
  from: number,
  to: number,
  moved: Set<string>,
): CalendarEvent[] {
  const startsAt = first(component, 'DTSTART');
  const start = startsAt && readTime(startsAt);
  if (!start || first(component, 'STATUS')?.value === 'CANCELLED') return [];

  const uid = first(component, 'UID')?.value ?? '';
  const isMoved = component.has('RECURRENCE-ID');
  const length = duration(component, start);
  const skipped = new Set(
    (component.get('EXDATE') ?? []).flatMap(({ parameters, value }) =>
      value.split(',').map((single) => instantOf({ parameters, value: single })),
    ),
  );
  const rule = first(component, 'RRULE')?.value;
  const walls = rule && !isMoved ? repeat(start, rule, to) : [start.wall];

  const events: CalendarEvent[] = [];
  for (const wall of walls) {
    const at = toInstant({ ...start, wall });
    const end = toInstant({ ...start, wall: wall + length });
    // An event without length still belongs to its moment.
    if (at >= to || Math.max(end, at + 1) <= from) continue;
    if (skipped.has(at) || (!isMoved && moved.has(`${uid} ${at}`))) continue;
    events.push({
      id: `${uid} ${at}`,
      title: unescape(first(component, 'SUMMARY')?.value ?? '') || 'Untitled event',
      description: unescape(first(component, 'DESCRIPTION')?.value ?? ''),
      start: at,
      end,
      allDay: start.allDay,
    });
  }
  return events;
}

function duration(component: Component, start: WallTime): number {
  const end = first(component, 'DTEND');
  const time = end && readTime(end);
  if (time) return Math.max(0, time.wall - start.wall);
  const text = first(component, 'DURATION')?.value ?? '';
  const match = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(text);
  if (!match) return start.allDay ? DAY : 0;
  const [weeks = 0, days = 0, hours = 0, minutes = 0, seconds = 0] = match
    .slice(1)
    .map((part) => Number(part ?? 0));
  return (weeks * 7 + days) * DAY + ((hours * 60 + minutes) * 60 + seconds) * 1000;
}

function readTime({ parameters, value }: Property): WallTime | null {
  const match = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?$/.exec(value.trim());
  if (!match) return null;
  const [year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0] = match
    .slice(1, 7)
    .map((part) => Number(part ?? 0));
  const allDay = match[4] === undefined;
  return {
    wall: Date.UTC(year, month - 1, day, hour, minute, second),
    zone: allDay ? null : match[7] === 'Z' ? 'UTC' : knownZone(parameters.TZID),
    allDay,
  };
}

function instantOf(property: Property): number {
  const time = readTime(property);
  return time ? toInstant(time) : Number.NaN;
}

const formats = new Map<string, Intl.DateTimeFormat | null>();

function formatFor(zone: string): Intl.DateTimeFormat | null {
  let format = formats.get(zone);
  if (format === undefined) {
    try {
      format = new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
      });
    } catch {
      format = null;
    }
    formats.set(zone, format);
  }
  return format;
}

/** Some programs use names only they know; local time is the best guess. */
const knownZone = (zone: string | undefined) => (zone && formatFor(zone) ? zone : null);

function toInstant({ wall, zone }: WallTime): number {
  if (zone === 'UTC') return wall;
  if (zone === null) {
    const date = new Date(wall);
    return new Date(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
    ).getTime();
  }
  // The offset depends on the result, so the first guess is corrected once.
  const guess = wall - offsetAt(wall, zone);
  return wall - offsetAt(guess, zone);
}

function offsetAt(instant: number, zone: string): number {
  const parts = Object.fromEntries(
    (formatFor(zone)?.formatToParts(instant) ?? []).map(({ type, value }) => [type, Number(value)]),
  );
  const { year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0 } = parts;
  return Date.UTC(year, month - 1, day, hour, minute, second) - Math.floor(instant / 1000) * 1000;
}

/** Wall times of a repeating event, up to the end of the range. */
function repeat(start: WallTime, rule: string, to: number): number[] {
  const parts = Object.fromEntries(rule.split(';').map((part) => part.split('=')));
  const interval = Math.max(1, Number(parts.INTERVAL ?? 1));
  const count = parts.COUNT ? Number(parts.COUNT) : Infinity;
  const until = parts.UNTIL ? readTime({ parameters: {}, value: parts.UNTIL }) : null;
  // A date alone includes the whole day.
  const limit = until ? (until.allDay ? until.wall + DAY - 1 : toInstant(until)) : Infinity;
  const candidates = PERIODS[parts.FREQ ?? ''];
  if (!candidates) return [start.wall];

  const found: number[] = [];
  for (let period = 0; period < MAX_REPEATS; period += 1) {
    for (const wall of candidates(start.wall, period * interval, parts)) {
      if (wall < start.wall) continue;
      const at = until?.allDay ? wall : toInstant({ ...start, wall });
      // A day of margin, as wall time and range are in different zones.
      if (found.length >= count || at > limit || wall > to + DAY) return found;
      found.push(wall);
    }
  }
  return found;
}

type Rule = Record<string, string | undefined>;

/** The times within the nth period after the start, in order. */
const PERIODS: Record<string, (start: number, offset: number, rule: Rule) => number[]> = {
  DAILY: (start, offset, rule) => {
    const wall = start + offset * DAY;
    const days = weekdays(rule);
    return days.length === 0 || days.some(({ day }) => day === new Date(wall).getUTCDay())
      ? [wall]
      : [];
  },
  WEEKLY: (start, offset, rule) => {
    const monday = start - ((new Date(start).getUTCDay() + 6) % 7) * DAY + offset * 7 * DAY;
    const days = weekdays(rule).map(({ day }) => (day + 6) % 7);
    if (days.length === 0) return [start + offset * 7 * DAY];
    return days.sort((a, b) => a - b).map((day) => monday + day * DAY);
  },
  MONTHLY: (start, offset, rule) => inMonth(start, offset, rule),
  YEARLY: (start, offset, rule) => {
    const month = new Date(start).getUTCMonth();
    const months = rule.BYMONTH?.split(',').map((value) => Number(value) - 1) ?? [month];
    return months
      .sort((a, b) => a - b)
      .flatMap((value) => inMonth(start, offset * 12 + value - month, rule));
  },
};

/** `2TU` is the second Tuesday, `-1FR` the last Friday and `MO` any Monday. */
function weekdays(rule: Rule): { day: number; nth: number }[] {
  return (rule.BYDAY?.split(',') ?? []).flatMap((text) => {
    const match = /^([+-]?\d+)?([A-Z]{2})$/.exec(text);
    const day = WEEKDAYS.indexOf(match?.[2] ?? '');
    return day < 0 ? [] : [{ day, nth: Number(match?.[1] ?? 0) }];
  });
}

function inMonth(start: number, months: number, rule: Rule): number[] {
  const origin = new Date(start);
  const month = Date.UTC(origin.getUTCFullYear(), origin.getUTCMonth() + months, 1);
  const time = start % DAY;
  const next = new Date(month);
  const length = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();

  const named = weekdays(rule).flatMap(({ day, nth }) => {
    const earliest = 1 + ((day - next.getUTCDay() + 7) % 7);
    const all = [];
    for (let date = earliest; date <= length; date += 7) all.push(date);
    if (nth === 0) return all;
    return all.slice(nth > 0 ? nth - 1 : nth).slice(0, 1);
  });
  const numbered = rule.BYMONTHDAY?.split(',').map((value) =>
    Number(value) < 0 ? length + 1 + Number(value) : Number(value),
  );
  const dates =
    named.length > 0
      ? named.filter((date) => numbered?.includes(date) ?? true)
      : (numbered ?? [origin.getUTCDate()]);
  return dates
    .filter((date) => date >= 1 && date <= length)
    .sort((a, b) => a - b)
    .map((date) => month + (date - 1) * DAY + time);
}

function unescape(text: string): string {
  return text.replace(/\\([nN,;\\])/g, (_, letter: string) =>
    letter.toLowerCase() === 'n' ? ' ' : letter,
  );
}
