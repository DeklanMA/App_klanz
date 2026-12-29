import { describe, expect, it } from 'vitest';
import { clockParts, formatBytes, formatDuration, formatUptime } from './format';

describe('format', () => {
  it('scales bytes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(250 * 1024 ** 2)).toBe('250 MB');
    expect(formatBytes(-5)).toBe('0 B');
  });

  it('formats playback time', () => {
    expect(formatDuration(65_000)).toBe('1:05');
    expect(formatDuration(3_725_000)).toBe('1:02:05');
  });

  it('separates the day period from the time', () => {
    const afternoon = new Date(2026, 0, 1, 14, 5);
    expect(clockParts(afternoon, false, 'en-US')).toEqual({ time: '02:05', period: 'PM' });
    expect(clockParts(afternoon, true, 'en-US')).toEqual({ time: '14:05', period: '' });
  });

  it('formats uptime', () => {
    expect(formatUptime(59)).toBe('0m');
    expect(formatUptime(3_660)).toBe('1h 1m');
    expect(formatUptime(90_000)).toBe('1d 1h');
  });
});
