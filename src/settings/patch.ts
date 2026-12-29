import type { Settings, SettingsPatch } from '@/ipc/types';

/** Local preview of a patch. Resets (`null`) wait for the backend's answer. */
export function applyPatch(settings: Settings, patch: SettingsPatch): Settings {
  const next: Record<string, object> = { ...settings };
  for (const [section, fields] of Object.entries(patch)) {
    const known = Object.entries(fields ?? {}).filter(([, value]) => value !== null);
    next[section] = { ...next[section], ...Object.fromEntries(known) };
  }
  return next as unknown as Settings;
}

/** Combines two patches; the later one wins. */
export function mergePatches(first: SettingsPatch, second: SettingsPatch): SettingsPatch {
  const merged: Record<string, object | undefined> = { ...first };
  for (const [section, fields] of Object.entries(second)) {
    merged[section] = { ...merged[section], ...fields };
  }
  return merged as SettingsPatch;
}
