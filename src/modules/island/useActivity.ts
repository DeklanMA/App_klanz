import { useEffect, useState } from 'react';
import { useFeed } from '@/hooks/useFeed';
import { useNotifications } from '@/hooks/useNotifications';
import { commands } from '@/ipc/commands';
import { on } from '@/ipc/events';
import type { Download, Media, Notification } from '@/ipc/types';
import { useSettings } from '@/settings/store';

const NOTIFICATION_TIME = 6_000;
const NO_DOWNLOADS: Download[] = [];
const NO_NOTIFICATIONS: Notification[] = [];

const onMedia = (handler: (media: Media | null) => void) => on('media:changed', handler);
const onDownloads = (handler: (downloads: Download[]) => void) => on('downloads:changed', handler);

/** Everything the island can show, filtered by what the user allows. */
export function useActivity() {
  const { showMedia, showDownloads, showNotifications } = useSettings((s) => s.island);
  const media = useFeed(commands.getMedia, onMedia, null);
  const downloads = useFeed(commands.getDownloads, onDownloads, NO_DOWNLOADS);
  const { latest, history, dismiss } = useAnnouncements();
  return {
    media: showMedia ? media : null,
    downloads: showDownloads ? downloads : NO_DOWNLOADS,
    notification: showNotifications ? latest : null,
    history: showNotifications ? history : NO_NOTIFICATIONS,
    dismiss,
  };
}

/** The one to announce now, and all that Windows still keeps. */
function useAnnouncements() {
  const history = useNotifications();
  // Whatever arrived before the island did is old news.
  const [seenUntil, setSeenUntil] = useState(() => Date.now());
  const latest = history.find(({ at }) => at > seenUntil) ?? null;
  const at = latest?.at;

  useEffect(() => {
    if (at === undefined) return;
    const timer = window.setTimeout(() => setSeenUntil(at), NOTIFICATION_TIME);
    return () => window.clearTimeout(timer);
  }, [at]);

  return { latest, history, dismiss: () => at !== undefined && setSeenUntil(at) };
}
