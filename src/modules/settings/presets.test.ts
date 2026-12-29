import { describe, expect, it } from 'vitest';
import type { Settings } from '@/ipc/types';
import { activePreset } from './presets';

const settings = (taskbar: string, windowsKey: boolean, island: boolean) =>
  ({
    dock: { enabled: true, taskbar },
    spotlight: { windowsKey },
    island: { enabled: island },
  }) as unknown as Settings;

describe('activePreset', () => {
  it('recognises presets and custom mixtures', () => {
    expect(activePreset(settings('hidden', true, true))).toBe('full');
    expect(activePreset(settings('normal', false, false))).toBe('minimal');
    expect(activePreset(settings('hidden', false, true))).toBeNull();
  });
});
