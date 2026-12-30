import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { commands, run } from '@/ipc/commands';

const HIDE_DELAY = 400;
/** Longer than the delay, or each check would put hiding off again. */
const CHECK_INTERVAL = 600;

type Areas = readonly RefObject<HTMLElement | null>[];

/**
 * Tracks hovering and whether to be tucked away. `areas` are the elements that
 * count as hovered; the array must be stable.
 *
 * Pointer events alone are not enough. None tells that the pointer left
 * something that vanished under it, such as a window preview that was clicked,
 * and an outdated position can cause new ones. So the real position decides.
 */
export function useAutoHide(enabled: boolean, busy: boolean, areas: Areas) {
  const [hovered, setHovered] = useState(false);
  const timer = useRef(0);

  const enter = useCallback(() => {
    window.clearTimeout(timer.current);
    run(isOver(areas).then((over) => over && setHovered(true)));
  }, [areas]);

  const leave = useCallback(() => {
    window.clearTimeout(timer.current);
    // Without auto-hide there is nothing to wait for.
    timer.current = window.setTimeout(() => setHovered(false), enabled ? HIDE_DELAY : 0);
  }, [enabled]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!hovered) return;
    let current = true;
    const check = async () => {
      const over = await isOver(areas);
      if (!current) return;
      if (over) window.clearTimeout(timer.current);
      else leave();
    };
    const interval = window.setInterval(() => run(check()), CHECK_INTERVAL);
    return () => {
      current = false;
      window.clearInterval(interval);
    };
  }, [hovered, leave, areas]);

  return { hovered, hidden: enabled && !hovered && !busy, enter, leave };
}

async function isOver(areas: Areas): Promise<boolean> {
  const pointer = await commands.getPointer();
  const target = pointer && document.elementFromPoint(...pointer);
  return !!target && areas.some((area) => area.current?.contains(target));
}
