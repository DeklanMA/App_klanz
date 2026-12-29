import { expect, it } from 'vitest';
import { following, startPhase, timeLeft, togglePause } from './focusTimer';

it('counts down, pauses and continues', () => {
  const focus = { workMinutes: 25, restMinutes: 5, timer: null };
  const running = startPhase(focus, 'work', 1_000);
  expect(timeLeft(running, 61_000)).toBe(24 * 60_000);
  const paused = togglePause(running, 61_000);
  expect(timeLeft(paused, 9e9)).toBe(24 * 60_000);
  expect(togglePause(paused, 100_000).endsAt).toBe(100_000 + 24 * 60_000);
  expect(timeLeft(running, 9e9)).toBe(0);
  expect(startPhase(focus, following('work'), 0).endsAt).toBe(5 * 60_000);
});
