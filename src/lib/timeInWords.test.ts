import { expect, it } from 'vitest';
import { timeInWords } from './timeInWords';

it.each([
  [9, 0, 'nine o’clock'],
  [9, 14, 'quarter past nine'],
  [12, 30, 'half past twelve'],
  [21, 35, 'twenty-five to ten'],
  [23, 58, 'twelve o’clock'],
])('says %i:%i', (hour, minute, words) => {
  expect(timeInWords(new Date(2026, 0, 1, hour, minute))).toBe(words);
});
