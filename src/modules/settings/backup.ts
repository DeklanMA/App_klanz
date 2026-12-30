import { commands } from '@/ipc/commands';
import type { Settings, SettingsPatch } from '@/ipc/types';

const SECTIONS: (keyof Settings)[] = [
  'general',
  'appearance',
  'dock',
  'island',
  'spotlight',
  'widgets',
  'agenda',
  'snippets',
  'displays',
  'quiet',
  'shelf',
  'clipboard',
  'focus',
  'calendar',
  'prayer',
  'wellness',
];

/** The known sections of a backup. The backend validates what is in them. */
export function parseBackup(text: string): SettingsPatch {
  const data: unknown = JSON.parse(text);
  const entries = SECTIONS.flatMap((section) => {
    const value = (data as Record<string, unknown> | null)?.[section];
    return typeof value === 'object' && value !== null ? [[section, value] as const] : [];
  });
  if (entries.length === 0) throw new Error('This file is not a Klanz backup.');
  return Object.fromEntries(entries);
}

export async function importBackup(file: File): Promise<void> {
  await commands.updateSettings(parseBackup(await file.text()));
}

/** Everything returns to its default, except what the user wrote: events and quick texts. */
export async function resetSettings(): Promise<void> {
  const sections = SECTIONS.filter((section) => section !== 'agenda' && section !== 'snippets');
  // Clearing a whole section is more than the typed patches allow for.
  const patch = Object.fromEntries(sections.map((section) => [section, null]));
  await commands.updateSettings(patch as unknown as SettingsPatch);
}
