export interface LyricLine {
  /** Milliseconds from the start of the track. */
  at: number;
  text: string;
}

interface LrcLibTrack {
  syncedLyrics: string | null;
}

/**
 * Looks up time-stamped lyrics on LRCLIB, a free database without accounts.
 * It receives the track's title and artist. `null` means there are none.
 */
export async function fetchLyrics(
  title: string,
  artist: string,
  signal: AbortSignal,
): Promise<LyricLine[] | null> {
  const query = new URLSearchParams({ track_name: title, artist_name: artist });
  const response = await fetch(`https://lrclib.net/api/search?${query}`, { signal });
  if (!response.ok) throw new Error(`lrclib.net answered ${response.status}`);
  const tracks = (await response.json()) as LrcLibTrack[];
  const lyrics = tracks.find(({ syncedLyrics }) => syncedLyrics)?.syncedLyrics;
  return lyrics ? parseLrc(lyrics) : null;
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
