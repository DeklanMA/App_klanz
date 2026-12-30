export interface Song {
  title: string;
  artist: string;
}

/** What uploaders add to a title in brackets. */
const NOISE =
  /\b(?:official|video|audio|visuali[sz]er|lyrics?|lirik|mv|m\/v|hd|hq|4k|remaster(?:ed)?|ost|clip|klip|teks|terjemahan|cover art|full)\b/i;
const FEATURING = /\s+(?:ft|feat|featuring)\b\.?.*$/i;
const CHANNEL = /\s*(?:-\s*topic|vevo|official(?:\s+(?:channel|music|artist))?)$/i;

/**
 * Songs a title may stand for, the likeliest first. Music players name title
 * and artist; videos are called `Artist - Song (Official Video)` and come
 * from a channel that need not be the artist.
 */
export function songGuesses({ title, artist }: Song): Song[] {
  const clean = tidy(title);
  const channel = artist.replace(CHANNEL, '').trim();
  const guesses = [{ title, artist }];
  const [left = '', ...rest] = clean.split(/\s+[-–—]\s+/);
  const right = rest.join(' - ');
  if (right) {
    guesses.push(
      { artist: left.replace(FEATURING, ''), title: right.replace(FEATURING, '') },
      { artist: right.replace(FEATURING, ''), title: left.replace(FEATURING, '') },
    );
  }
  guesses.push({ title: clean.replace(FEATURING, ''), artist: channel });

  const seen = new Set<string>();
  return guesses.filter((guess) => {
    const key = `${guess.artist}\n${guess.title}`.toLowerCase();
    if (!guess.title || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function tidy(title: string): string {
  return title
    .replace(/[([【][^)\]】]*[)\]】]/g, (part) => (NOISE.test(part) ? ' ' : part))
    .replace(/\s*[|｜].*$/, '')
    .replace(
      /\s+(?:official\s+)?(?:music\s+|lyrics?\s+|lirik\s+)?(?:video|audio|lyrics?|lirik|mv)\s*$/i,
      '',
    )
    .replace(/["“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
