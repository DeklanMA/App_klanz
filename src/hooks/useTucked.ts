import { getCurrentWindow } from '@tauri-apps/api/window';
import { commands } from '@/ipc/commands';
import { on } from '@/ipc/events';
import { useFeed } from './useFeed';

const NONE: string[] = [];
const onTucked = (handler: (labels: string[]) => void) => on('tucked:changed', handler);

/** Whether this window should stay out of sight until the pointer comes. */
export function useTucked(): boolean {
  return useFeed(commands.getTucked, onTucked, NONE).includes(getCurrentWindow().label);
}
