import { useEffect, useState } from 'react';
import type { Media } from '@/ipc/types';
import { fetchLyrics, lineAt, type LyricLine } from '@/lib/lyrics';
import { playbackPosition } from './activity';

export type LyricsState =
  { status: 'loading' | 'missing' | 'failed' } | { status: 'ready'; lines: LyricLine[] };

export interface Lyrics {
  state: LyricsState;
  /** Milliseconds the user shifted the lyrics by; resets with the track. */
  offset: number;
  setOffset: (offset: number) => void;
}

/** Seconds. */
const MAX_SONG = 15 * 60;

/** Lyrics for the current track. Nothing is requested while `media` is `null`. */
export function useLyrics(media: Media | null): Lyrics {
  const title = media?.title ?? '';
  const artist = media?.artist ?? '';
  const duration = Math.round((media?.durationMs ?? 0) / 1000);
  // Films, streams and long mixes are not songs; streams also keep growing.
  const isSong = title !== '' && duration < MAX_SONG;
  const track = `${artist}\n${title}`;
  const [result, setResult] = useState<{ track: string; state: LyricsState } | null>(null);
  const [shift, setShift] = useState({ track, offset: 0 });

  useEffect(() => {
    if (!isSong) return;
    const abort = new AbortController();
    const finish = (state: LyricsState) => setResult({ track, state });
    fetchLyrics({ title, artist }, duration, abort.signal).then(
      (lines) => finish(lines ? { status: 'ready', lines } : { status: 'missing' }),
      (error: unknown) => {
        if (abort.signal.aborted) return;
        console.error(error);
        finish({ status: 'failed' });
      },
    );
    return () => abort.abort();
  }, [track, title, artist, duration, isSong]);

  return {
    state:
      isSong && result?.track === track ? result.state : { status: isSong ? 'loading' : 'missing' },
    offset: shift.track === track ? shift.offset : 0,
    setOffset: (offset) => setShift({ track, offset }),
  };
}

/** The index of the current line; wakes up only when the next one starts. */
export function useCurrentLine(lines: LyricLine[], media: Media, offset: number): number {
  const [now, setNow] = useState(() => Date.now());
  const index = lineAt(lines, playbackPosition(media, now) + offset);

  useEffect(() => {
    let timer = 0;
    const update = () => {
      const time = Date.now();
      setNow(time);
      const position = playbackPosition(media, time) + offset;
      const next = lines[lineAt(lines, position) + 1];
      // A few milliseconds late rather than early, which would find the old line.
      if (media.playing && next) timer = window.setTimeout(update, next.at - position + 5);
    };
    timer = window.setTimeout(update, 0);
    return () => window.clearTimeout(timer);
  }, [lines, media, offset]);

  return index;
}
