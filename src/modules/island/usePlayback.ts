import { useNow } from '@/hooks/useNow';
import type { Media } from '@/ipc/types';
import { playbackPosition } from './activity';

/** Playback progress, refreshed every second. */
export function usePlayback(media: Media): { position: number; share: number } {
  const now = useNow('second');
  const position = playbackPosition(media, now.getTime());
  return { position, share: media.durationMs > 0 ? position / media.durationMs : 0 };
}
