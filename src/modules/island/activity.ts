import type { Download, FocusTimer, Media, Notification, Volume } from '@/ipc/types';
import type { Notice } from './notices';

export type Activity =
  | { kind: 'volume'; volume: Volume }
  | { kind: 'notice'; notice: Notice }
  | { kind: 'notification'; notification: Notification }
  | { kind: 'downloads'; downloads: Download[] }
  | { kind: 'media'; media: Media }
  | { kind: 'focus'; timer: FocusTimer }
  | { kind: 'idle' };

interface Candidates {
  volume: Volume | null;
  notice: Notice | null;
  notification: Notification | null;
  downloads: Download[];
  media: Media | null;
  timer: FocusTimer | null;
}

/** Decides what the collapsed island shows: the most urgent thing first. */
export function pickActivity(candidates: Candidates): Activity {
  const { volume, notice, notification, downloads, media, timer } = candidates;
  if (volume) return { kind: 'volume', volume };
  if (notice) return { kind: 'notice', notice };
  if (notification) return { kind: 'notification', notification };
  if (downloads.length > 0) return { kind: 'downloads', downloads };
  if (media?.playing) return { kind: 'media', media };
  if (timer) return { kind: 'focus', timer };
  return { kind: 'idle' };
}

/** Where playback is now, extrapolated from the last reported position. */
export function playbackPosition(media: Media, now: number): number {
  const elapsed = media.playing ? Math.max(0, now - media.updatedAtMs) : 0;
  const position = media.positionMs + elapsed;
  return media.durationMs > 0 ? Math.min(position, media.durationMs) : position;
}

export function summarizeDownloads(downloads: Download[]) {
  const [first] = downloads;
  return {
    title:
      downloads.length === 1 ? (first?.name ?? 'Downloading') : `${downloads.length} downloads`,
    bytes: downloads.reduce((sum, { bytes }) => sum + bytes, 0),
    bytesPerSecond: downloads.reduce((sum, { bytesPerSecond }) => sum + bytesPerSecond, 0),
  };
}
