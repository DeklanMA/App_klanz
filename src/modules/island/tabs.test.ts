import { expect, it } from 'vitest';
import type { IslandTab, TabId } from '@/ipc/types';
import { moveTab, reorderVisible } from './tabs';

const tabs: IslandTab[] = [
  { id: 'media', enabled: true },
  { id: 'prayer', enabled: false },
  { id: 'focus', enabled: true },
  { id: 'shelf', enabled: true },
];
const ids = (list: IslandTab[]): TabId[] => list.map(({ id }) => id);

it('keeps hidden tabs in place while others are sorted', () => {
  expect(ids(reorderVisible(tabs, ['shelf', 'media', 'focus']))).toEqual([
    'shelf',
    'prayer',
    'media',
    'focus',
  ]);
});

it('moves tabs within the list', () => {
  expect(ids(moveTab(tabs, 1, -1))).toEqual(['prayer', 'media', 'focus', 'shelf']);
  expect(moveTab(tabs, 0, -1)).toBe(tabs);
  expect(moveTab(tabs, 3, 1)).toBe(tabs);
});
