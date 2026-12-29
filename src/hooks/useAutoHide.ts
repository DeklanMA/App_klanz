import { useCallback, useEffect, useRef, useState } from 'react';

const HIDE_DELAY = 400;

/** Tracks hovering and whether to be tucked away. */
export function useAutoHide(enabled: boolean, busy: boolean) {
  const [hovered, setHovered] = useState(false);
  const timer = useRef(0);

  const enter = useCallback(() => {
    window.clearTimeout(timer.current);
    setHovered(true);
  }, []);

  const leave = useCallback(() => {
    window.clearTimeout(timer.current);
    // Without auto-hide there is nothing to wait for.
    timer.current = window.setTimeout(() => setHovered(false), enabled ? HIDE_DELAY : 0);
  }, [enabled]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { hovered, hidden: enabled && !hovered && !busy, enter, leave };
}
