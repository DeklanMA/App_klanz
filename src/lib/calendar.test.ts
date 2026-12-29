import { describe, expect, it } from 'vitest';
import { dateKey, eventDays, monthDays } from './calendar';

describe('monthDays', () => {
  it('starts on the given weekday and covers the whole month', () => {
    const days = monthDays(2026, 11, 1).map(dateKey);
    expect(days.slice(0, 2)).toEqual(['2026-11-30', '2026-12-01']);
    expect(days).toHaveLength(42);
    expect(days.at(-1)).toBe('2027-01-10');
  });
});

describe('eventDays', () => {
  const at = (day: number, hour = 0) => new Date(2026, 7, day, hour).getTime();

  it('covers every day an event touches, but not the one it ends before', () => {
    expect(eventDays({ start: at(17), end: at(18) })).toEqual(['2026-08-17']);
    expect(eventDays({ start: at(17, 22), end: at(18, 2) })).toEqual(['2026-08-17', '2026-08-18']);
    expect(eventDays({ start: at(17, 9), end: at(17, 9) })).toEqual(['2026-08-17']);
  });
});
