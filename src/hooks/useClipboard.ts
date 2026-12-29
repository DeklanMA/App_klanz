import { commands } from '@/ipc/commands';
import { on } from '@/ipc/events';
import type { ClipboardItem } from '@/ipc/types';
import { useFeed } from './useFeed';

const EMPTY: ClipboardItem[] = [];
const onClipboard = (handler: (items: ClipboardItem[]) => void) => on('clipboard:changed', handler);

/** The clipboard history, newest first. */
export const useClipboard = () => useFeed(commands.getClipboard, onClipboard, EMPTY);
