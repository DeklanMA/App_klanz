import { songGuesses, type Song } from './songGuesses';

export interface LyricLine {
  /** Milliseconds from the start of the track. */
  at: number;
  text: string;
}

interface LrcLibTrack {
  syncedLyrics: string | null;
  /** Seconds. */
  duration: number;
}

/** Seconds by which a video may differ from the song, for its intro and end. */
const TOLERANCE = 25;

/**
 * Looks up time-stamped lyrics on LRCLIB, a free database without accounts.
 * It receives the track's title and artist. `null` means there are none.
 * `duration` is in seconds, or 0 if it is not known.
 */
export async function fetchLyrics(
  song: Song,
  duration: number,
  signal: AbortSignal,
): Promise<LyricLine[] | null> {
  for (const [index, guess] of songGuesses(song).entries()) {
    const tracks = await search(guess, signal);
    // A guess could hit another song, so the length has to agree.
    const lyrics = closest(tracks, duration, index === 0 ? Infinity : TOLERANCE);
    if (lyrics) return parseLrc(lyrics);
  }
  return null;
}

async function search({ title, artist }: Song, signal: AbortSignal): Promise<LrcLibTrack[]> {
  const query = new URLSearchParams({ track_name: title, artist_name: artist });
  const response = await fetch(`https://lrclib.net/api/search?${query}`, { signal });
  if (!response.ok) throw new Error(`lrclib.net answered ${response.status}`);
  return (await response.json()) as LrcLibTrack[];
}

/** Synced lyrics of the version whose length is nearest. */
export function closest(tracks: LrcLibTrack[], duration: number, tolerance: number): string | null {
  const distance = (track: LrcLibTrack) => (duration ? Math.abs(track.duration - duration) : 0);
  const [best] = tracks
    .filter((track) => track.syncedLyrics && distance(track) <= tolerance)
    .sort((a, b) => distance(a) - distance(b));
  return best?.syncedLyrics ?? null;
}

/** Parses `[mm:ss.xx] text` lines; a line may carry several time stamps. */
export function parseLrc(source: string): LyricLine[] {
  return source
    .split('\n')
    .flatMap((line) => {
      const text = line.replace(/\[[^\]]*\]/g, '').trim();
      return [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)].map(([, minutes, seconds]) => ({
        at: Math.round((Number(minutes) * 60 + Number(seconds)) * 1000),
        text,
      }));
    })
    .sort((first, second) => first.at - second.at);
}

/** Index of the line being sung, or -1 before the first one. */
export function lineAt(lines: LyricLine[], position: number): number {
  return lines.findLastIndex(({ at }) => at <= position);
}
