import { describe, expect, it } from 'vitest';
import type { PrayerMethod } from '@/ipc/types';
import { isDaytime, prayerTimes } from './prayer';

const JAKARTA = { name: 'Jakarta', latitude: -6.2088, longitude: 106.8456 };
const LONDON = { name: 'London', latitude: 51.5074, longitude: -0.1278 };

/** Minutes of the day, to compare with published tables. */
const minutes = (text: string) => {
  const [hour = 0, minute = 0] = text.split(':').map(Number);
  return hour * 60 + minute;
};

function check(
  place: typeof JAKARTA,
  [date, offset]: [Date, number],
  method: PrayerMethod,
  hanafi: boolean,
  expected: string[],
  { margin = 0, tolerance = 1 } = {},
) {
  const found = prayerTimes(date, place, method, hanafi);
  expect(found).toHaveLength(expected.length);
  found.forEach(({ name, at }, index) => {
    const local = new Date(at + offset * 3_600_000);
    const shift = name === 'Sunrise' ? -margin : margin;
    const wanted = minutes(expected[index] ?? '') + shift;
    const actual = local.getUTCHours() * 60 + local.getUTCMinutes();
    expect(Math.abs(actual - wanted), name).toBeLessThanOrEqual(tolerance);
  });
}

describe('prayerTimes', () => {
  // Reference values from aladhan.com.
  it('matches published times near the equator', () => {
    const day: [Date, number] = [new Date(2026, 5, 15), 7];
    check(JAKARTA, day, 'muslimWorldLeague', false, [
      '4:45',
      '6:00',
      '11:53',
      '15:15',
      '17:46',
      '18:57',
    ]);
    check(JAKARTA, day, 'ummAlQura', false, ['4:43', '6:00', '11:53', '15:15', '17:46', '19:16']);
    const kemenag = ['4:36', '6:00', '11:53', '15:15', '17:46', '19:01'];
    check(JAKARTA, day, 'kemenag', false, kemenag, { margin: 2 });
  });

  it('matches published times in a northern winter', () => {
    // A low sun moves its shadow quickly, so rounding shows more.
    const expected = ['5:59', '8:00', '12:10', '14:32', '16:21', '18:15'];
    const day: [Date, number] = [new Date(2026, 0, 15), 0];
    check(LONDON, day, 'muslimWorldLeague', true, expected, { tolerance: 2 });
  });

  it('leaves out what does not happen', () => {
    const names = prayerTimes(new Date(2026, 5, 21), LONDON, 'kemenag').map(({ name }) => name);
    expect(names).toEqual(['Sunrise', 'Dhuhr', 'Asr', 'Maghrib']);
  });
});

it('tells day from night', () => {
  expect(isDaytime(new Date(2026, 5, 15, 12), null)).toBe(true);
  expect(isDaytime(new Date(2026, 5, 15, 23), null)).toBe(false);
  expect(isDaytime(new Date(Date.UTC(2026, 5, 15, 5)), JAKARTA)).toBe(true);
  expect(isDaytime(new Date(Date.UTC(2026, 5, 15, 15)), JAKARTA)).toBe(false);
});
