import { describe, expect, it } from 'vitest';
import { parseCalendar } from './ics';

const event = (...lines: string[]) =>
  ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:a', ...lines, 'END:VEVENT', 'END:VCALENDAR'].join(
    '\r\n',
  );
const utc = (text: string) => Date.parse(`${text}Z`);
const YEAR = [utc('2026-01-01T00:00'), utc('2027-01-01T00:00')] as const;
const starts = (text: string) =>
  parseCalendar(text, ...YEAR).map(({ start }) => new Date(start).toISOString().slice(0, 16));

describe('parseCalendar', () => {
  it('reads folded lines, escapes and ignores alarms', () => {
    const [found] = parseCalendar(
      event(
        'DTSTART:20260310T090000Z',
        'DTEND:20260310T100000Z',
        'SUMMARY:Lunch\\, then',
        '  coffee',
        'BEGIN:VALARM',
        'SUMMARY:Alarm',
        'END:VALARM',
      ),
      ...YEAR,
    );
    expect(found?.title).toBe('Lunch, then coffee');
    expect(found?.end).toBe(utc('2026-03-10T10:00'));
  });

  it('places whole days in local time', () => {
    const [found] = parseCalendar(event('DTSTART;VALUE=DATE:20260817'), ...YEAR);
    expect(found?.allDay).toBe(true);
    expect(found?.start).toBe(new Date(2026, 7, 17).getTime());
    expect(found?.end).toBe(new Date(2026, 7, 18).getTime());
  });

  it('keeps the time of day across daylight saving', () => {
    const text = event(
      'DTSTART;TZID="America/New_York":20260301T090000',
      'RRULE:FREQ=WEEKLY;COUNT=3',
    );
    expect(starts(text)).toEqual(['2026-03-01T14:00', '2026-03-08T13:00', '2026-03-15T13:00']);
  });

  it('repeats on weekdays, with exceptions and an end', () => {
    const text = event(
      'DTSTART:20260105T080000Z',
      'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=WE,MO;UNTIL=20260121T080000Z',
      'EXDATE:20260107T080000Z',
    );
    expect(starts(text)).toEqual(['2026-01-05T08:00', '2026-01-19T08:00', '2026-01-21T08:00']);
  });

  it('finds the last Friday and skips months without a 31st', () => {
    expect(
      starts(event('DTSTART:20260130T080000Z', 'RRULE:FREQ=MONTHLY;BYDAY=-1FR;COUNT=3')),
    ).toEqual(['2026-01-30T08:00', '2026-02-27T08:00', '2026-03-27T08:00']);
    expect(starts(event('DTSTART:20260131T080000Z', 'RRULE:FREQ=MONTHLY;COUNT=2'))).toEqual([
      '2026-01-31T08:00',
      '2026-03-31T08:00',
    ]);
  });

  it("finds this year's date of an old yearly event", () => {
    expect(starts(event('DTSTART:19990504T080000Z', 'RRULE:FREQ=YEARLY'))).toEqual([
      '2026-05-04T08:00',
    ]);
  });

  it('replaces a moved repeat', () => {
    const text = [
      event('DTSTART:20260105T080000Z', 'RRULE:FREQ=DAILY;COUNT=2'),
      event('RECURRENCE-ID:20260106T080000Z', 'DTSTART:20260106T150000Z'),
    ].join('\r\n');
    expect(starts(text)).toEqual(['2026-01-05T08:00', '2026-01-06T15:00']);
  });
});
