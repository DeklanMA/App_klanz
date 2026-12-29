import { describe, expect, it } from 'vitest';
import type { Settings } from '@/ipc/types';
import { applyPatch, mergePatches } from './patch';

const settings = {
  appearance: { blur: 60, accent: '#ffffff' },
  widgets: { locked: false, place: { name: 'Bandung' } },
} as unknown as Settings;

describe('settings patches', () => {
  it('changes only the given fields and keeps other sections identical', () => {
    const next = applyPatch(settings, { appearance: { blur: 10 } });
    expect(next.appearance).toEqual({ blur: 10, accent: '#ffffff' });
    expect(next.widgets).toBe(settings.widgets);
    expect(settings.appearance.blur).toBe(60);
  });

  it('leaves resets to the backend', () => {
    expect(applyPatch(settings, { appearance: { blur: null } }).appearance.blur).toBe(60);
  });

  it('merges per field, later wins', () => {
    const merged = mergePatches(
      { appearance: { blur: 1, transparency: 2 } },
      { appearance: { blur: 3 }, widgets: { locked: true } },
    );
    expect(merged).toEqual({
      appearance: { blur: 3, transparency: 2 },
      widgets: { locked: true },
    });
  });
});
