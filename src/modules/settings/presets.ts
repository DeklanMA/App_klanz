import type { Settings, SettingsPatch } from '@/ipc/types';

export type PresetId = 'full' | 'hybrid' | 'minimal';

export interface Preset {
  id: PresetId;
  name: string;
  description: string;
  patch: SettingsPatch;
}

export const PRESETS: Preset[] = [
  {
    id: 'full',
    name: 'Full Desktop',
    description: 'Hides the Windows taskbar, opens the launcher on Start and shows the island.',
    patch: {
      dock: { enabled: true, taskbar: 'hidden' },
      spotlight: { windowsKey: true },
      island: { enabled: true },
    },
  },
  {
    id: 'hybrid',
    name: 'Hybrid',
    description: 'The Windows taskbar slides away and the Windows key keeps opening Start.',
    patch: {
      dock: { enabled: true, taskbar: 'autoHide' },
      spotlight: { windowsKey: false },
      island: { enabled: true },
    },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Just the dock, above the normal taskbar and without the island.',
    patch: {
      dock: { enabled: true, taskbar: 'normal' },
      spotlight: { windowsKey: false },
      island: { enabled: false },
    },
  },
];

/** The preset the settings currently match, if any. */
export function activePreset(settings: Settings): PresetId | null {
  const matches = ({ patch }: Preset) =>
    Object.entries(patch).every(([section, fields]) =>
      Object.entries(fields).every(
        ([key, value]) =>
          (settings[section as keyof Settings] as unknown as Record<string, unknown>)[key] ===
          value,
      ),
    );
  return PRESETS.find(matches)?.id ?? null;
}
