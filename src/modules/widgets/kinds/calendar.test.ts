import { expect, it } from 'vitest';
import { firstDayOfWeek, monthGrid } from './calendar';

it('lays out a month from the given first weekday', () => {
  // 1 February 2026 is a Sunday.
  expect(monthGrid(2026, 1, 0)).toHaveLength(4);
  expect(monthGrid(2026, 1, 0)[0]).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect(monthGrid(2026, 1, 1)[0]).toEqual([null, null, null, null, null, null, 1]);
  expect(monthGrid(2028, 1, 1).flat().filter(Boolean)).toHaveLength(29);
});

it('knows where weeks start', () => {
  expect(firstDayOfWeek('en-US')).toBe(0);
  expect(firstDayOfWeek('de-DE')).toBe(1);
});
