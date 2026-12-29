import { create } from 'zustand';
import { commands } from '@/ipc/commands';
import { on } from '@/ipc/events';
import type { Settings, SettingsPatch } from '@/ipc/types';
import { applyPatch, mergePatches } from './patch';

const SEND_DELAY = 60;

interface SettingsState {
  /** `null` only until `loadSettings` resolves, before anything renders. */
  settings: Settings | null;
}

const useStore = create<SettingsState>(() => ({ settings: null }));

/** Reads part of the settings. Select existing objects, not fresh ones. */
export function useSettings<T>(select: (settings: Settings) => T): T {
  return useStore(({ settings }) => {
    if (!settings) throw new Error('settings were read before they were loaded');
    return select(settings);
  });
}

export async function loadSettings(): Promise<void> {
  on('settings:changed', (settings) => {
    // While an edit is on its way, the local state is ahead of the backend.
    if (!pending) useStore.setState({ settings });
  });
  useStore.setState({ settings: await commands.getSettings() });
}

let pending: SettingsPatch | null = null;

/**
 * Applies a change immediately and sends it shortly after, so dragging a
 * slider stays smooth without writing the file on every pixel.
 */
export function updateSettings(patch: SettingsPatch): void {
  const { settings } = useStore.getState();
  if (settings) useStore.setState({ settings: applyPatch(settings, patch) });

  if (pending) {
    pending = mergePatches(pending, patch);
    return;
  }
  pending = patch;
  window.setTimeout(() => void send(), SEND_DELAY);
}

async function send(): Promise<void> {
  const patch = pending;
  pending = null;
  if (!patch) return;
  try {
    const settings = await commands.updateSettings(patch);
    if (!pending) useStore.setState({ settings });
  } catch (error) {
    console.error(error);
    useStore.setState({ settings: await commands.getSettings() });
  }
}
