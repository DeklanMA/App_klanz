import { Bell } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import type { Media } from '@/ipc/types';
import { pickActivity, playbackPosition, summarizeDownloads } from './activity';

const media: Media = {
  app: 'Player',
  title: 'Song',
  artist: 'Artist',
  playing: true,
  positionMs: 1_000,
  durationMs: 10_000,
  updatedAtMs: 5_000,
  artwork: null,
};
const download = { name: 'a.zip', bytes: 10, bytesPerSecond: 5 };
const notification = { id: 1, app: 'Mail', appId: 'mail', title: 'Hi', body: '', at: 0 };

describe('pickActivity', () => {
  it('prefers urgent activity', () => {
    const timer = { phase: 'work' as const, endsAt: 1, remaining: 1 };
    const notice = { icon: Bell, title: 'Drink', body: '' };
    const all = { volume: null, notice, notification, downloads: [download], media, timer };
    expect(pickActivity({ ...all, volume: { level: 5, muted: false } }).kind).toBe('volume');
    expect(pickActivity(all).kind).toBe('notice');
    expect(pickActivity({ ...all, notice: null }).kind).toBe('notification');
    const quiet = { ...all, notice: null, notification: null };
    expect(pickActivity(quiet).kind).toBe('downloads');
    expect(pickActivity({ ...quiet, downloads: [] }).kind).toBe('media');
    const paused = { ...quiet, downloads: [], media: { ...media, playing: false } };
    expect(pickActivity(paused).kind).toBe('focus');
    expect(pickActivity({ ...paused, timer: null }).kind).toBe('idle');
  });
});

describe('playbackPosition', () => {
  it('advances only while playing and never past the end', () => {
    expect(playbackPosition(media, 7_000)).toBe(3_000);
    expect(playbackPosition(media, 99_000)).toBe(10_000);
    expect(playbackPosition(media, 0)).toBe(1_000);
    expect(playbackPosition({ ...media, playing: false }, 7_000)).toBe(1_000);
  });
});

it('summarises downloads', () => {
  expect(summarizeDownloads([download]).title).toBe('a.zip');
  expect(summarizeDownloads([{ ...download, name: null }]).title).toBe('Downloading');
  expect(summarizeDownloads([download, download])).toEqual({
    title: '2 downloads',
    bytes: 20,
    bytesPerSecond: 10,
  });
});
