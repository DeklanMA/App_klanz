import { expect, it } from 'vitest';
import { shortcutFrom } from './shortcut';

const press = (code: string, key: string, held: object = {}) =>
  shortcutFrom({
    code,
    key,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...held,
  });

it('describes complete shortcuts', () => {
  expect(press('Space', ' ', { altKey: true })).toBe('Alt+Space');
  expect(press('KeyK', 'K', { ctrlKey: true, shiftKey: true })).toBe('Ctrl+Shift+K');
  expect(press('Digit1', '1', { metaKey: true })).toBe('Super+1');
});

it('waits for a modifier and a key', () => {
  expect(press('AltLeft', 'Alt', { altKey: true })).toBeNull();
  expect(press('KeyA', 'a')).toBeNull();
  expect(press('KeyA', 'A', { shiftKey: true })).toBeNull();
});
