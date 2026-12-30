import { expect, it } from 'vitest';
import { songGuesses } from './songGuesses';

const guess = (title: string, artist: string) =>
  songGuesses({ title, artist }).map((song) => `${song.artist} / ${song.title}`);

it('takes the names of players as they are', () => {
  expect(guess('Tak Kan Pernah Ada', 'Geisha')).toEqual(['Geisha / Tak Kan Pernah Ada']);
});

it.each([
  [
    'Geisha - Tak Kan Pernah Ada (Official Music Video)',
    'Musica Studios',
    'Geisha / Tak Kan Pernah Ada',
  ],
  [
    'Repvblik - Hanya Ingin Kau Tahu | Official Lyric Video',
    'Label',
    'Repvblik / Hanya Ingin Kau Tahu',
  ],
  ['HONNE - COMING HOME (feat. NIKI) [Lirik]', 'x', 'HONNE / COMING HOME (feat. NIKI)'],
  ['Raim Laode - Menari-nari Lirik Video', 'x', 'Raim Laode / Menari-nari'],
  ['Alan Walker ft. Someone – Faded Lyrics', 'x', 'Alan Walker / Faded'],
])('reads %s', (title, artist, expected) => {
  expect(guess(title, artist)[1]).toBe(expected);
});

it('falls back to the channel as the artist', () => {
  expect(guess('Perfect (Official Music Video)', 'EdSheeranVEVO')).toContain('EdSheeran / Perfect');
  expect(guess('Kisah Tak Sempurna', 'Samsons - Topic')).toContain('Samsons / Kisah Tak Sempurna');
});
