import type { FocusTimer, Settings } from '@/ipc/types';

type Focus = Settings['focus'];

const MINUTE = 60_000;

export const phaseLength = (focus: Focus, phase: FocusTimer['phase']) =>
  (phase === 'work' ? focus.workMinutes : focus.restMinutes) * MINUTE;

export function timeLeft(timer: FocusTimer, now: number): number {
  return timer.endsAt === null ? timer.remaining : Math.max(0, timer.endsAt - now);
}

export function startPhase(focus: Focus, phase: FocusTimer['phase'], now: number): FocusTimer {
  const remaining = phaseLength(focus, phase);
  return { phase, remaining, endsAt: now + remaining };
}

/** Pauses a running timer and continues a paused one. */
export function togglePause(timer: FocusTimer, now: number): FocusTimer {
  const remaining = timeLeft(timer, now);
  return { ...timer, remaining, endsAt: timer.endsAt === null ? now + remaining : null };
}

/** Work and rest take turns. */
export const following = (phase: FocusTimer['phase']) => (phase === 'work' ? 'rest' : 'work');
