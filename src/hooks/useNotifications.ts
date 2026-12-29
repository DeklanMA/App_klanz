import { useFeed } from '@/hooks/useFeed';
import { commands } from '@/ipc/commands';
import { on } from '@/ipc/events';
import type { Notification } from '@/ipc/types';

const NONE: Notification[] = [];

const onNotifications = (handler: (items: Notification[]) => void) =>
  on('notifications:changed', handler);

/** What the Windows notification centre holds, newest first. */
export const useNotifications = () => useFeed(commands.getNotifications, onNotifications, NONE);
