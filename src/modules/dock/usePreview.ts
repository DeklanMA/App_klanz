import { useCallback, useEffect, useRef, useState } from 'react';

const OPEN_DELAY = 280;
/** Enough to cross the gap between an icon and its preview. */
const CLOSE_DELAY = 220;

export interface PreviewTarget {
  id: string;
  center: number;
}

/** Decides which app's windows are being previewed. */
export function usePreview() {
  const [target, setTarget] = useState<PreviewTarget | null>(null);
  const timer = useRef(0);

  const change = useCallback((next: PreviewTarget | null, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setTarget(next), delay);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return {
    target,
    open: useCallback(
      // Once one preview is open, moving along the dock switches quickly.
      (next: PreviewTarget) => change(next, target ? 60 : OPEN_DELAY),
      [change, target],
    ),
    hold: useCallback(() => window.clearTimeout(timer.current), []),
    release: useCallback(() => change(null, CLOSE_DELAY), [change]),
    close: useCallback(() => change(null, 0), [change]),
  };
}
