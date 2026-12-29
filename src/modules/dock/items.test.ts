import { describe, expect, it } from 'vitest';
import { buildEntries, pinPaths } from './items';

const pinned = [
  { id: 'Chrome', name: 'Chrome' },
  { id: 'Code', name: 'Code' },
];
const running = [
  { id: 'Zed', name: 'Zed', windows: [3] },
  { id: 'chrome', name: 'Chrome', windows: [1, 2] },
  { id: 'Figma', name: 'Figma', windows: [4] },
];

describe('buildEntries', () => {
  it('attaches windows to pinned apps regardless of case', () => {
    const entries = buildEntries(pinned, running, true);
    expect(entries.pinned.map(({ windows }) => windows)).toEqual([[1, 2], []]);
  });

  it('lists other running apps in a stable order, if wanted', () => {
    const names = (show: boolean) =>
      buildEntries(pinned, running, show).unpinned.map(({ name }) => name);
    expect(names(true)).toEqual(['Figma', 'Zed']);
    expect(names(false)).toEqual([]);
  });
});

it('pins dropped files once, under a clean name', () => {
  const once = pinPaths(pinned, ['C:\\Tools\\My App.v2.lnk', 'C:\\Work\\']);
  expect(once.slice(2).map(({ name }) => name)).toEqual(['My App.v2', 'Work']);
  expect(pinPaths(once, ['c:\\tools\\my app.v2.lnk'])).toHaveLength(4);
});
