import { useEffect, useRef } from 'react';

/** Timers stand still while the computer sleeps, so the clock is checked. */
const CHECK = 60_000;
/** Older than this is no longer worth interrupting for. */
const TOO_LATE = 2 * 60_000;

/** Calls back at a point in time, and does nothing at all without one. */
export function useAlarm(at: number | null, ring: () => void, always = false): void {
  const latest = useRef(ring);
  useEffect(() => {
    latest.current = ring;
  });

  useEffect(() => {
    if (at === null) return;
    let timer = 0;
    const wait = () => {
      const left = at - Date.now();
      if (left > 0) timer = window.setTimeout(wait, Math.min(left, CHECK));
      else if (always || left > -TOO_LATE) latest.current();
    };
    wait();
    return () => window.clearTimeout(timer);
  }, [at, always]);
}
