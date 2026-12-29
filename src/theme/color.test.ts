import { expect, it } from 'vitest';
import { readableOn } from './color';

it('keeps text on the accent readable', () => {
  expect(readableOn('#0a84ff')).toBe('#ffffff');
  expect(readableOn('#ffd60a')).toBe('#000000');
  expect(readableOn('#ffffff')).toBe('#000000');
});
