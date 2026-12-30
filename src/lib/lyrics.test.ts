import { expect, it } from 'vitest';
import { closest, lineAt, parseLrc } from './lyrics';

const lines = parseLrc('[ar:Someone]\n[00:12.50] First\n[01:02.00][00:30] Chorus\n[00:20.00]\n');

it('parses time stamps, repeats and pauses', () => {
  expect(lines).toEqual([
    { at: 12_500, text: 'First' },
    { at: 20_000, text: '' },
    { at: 30_000, text: 'Chorus' },
    { at: 62_000, text: 'Chorus' },
  ]);
});

it('finds the current line', () => {
  expect(lineAt(lines, 0)).toBe(-1);
  expect(lineAt(lines, 12_500)).toBe(0);
  expect(lineAt(lines, 999_999)).toBe(3);
});

it('prefers the version of the same length', () => {
  const tracks = [
    { syncedLyrics: 'album', duration: 213 },
    { syncedLyrics: null, duration: 240 },
    { syncedLyrics: 'live', duration: 250 },
  ];
  expect(closest(tracks, 245, 25)).toBe('live');
  expect(closest(tracks, 0, 25)).toBe('album');
  expect(closest(tracks, 600, 25)).toBeNull();
});
