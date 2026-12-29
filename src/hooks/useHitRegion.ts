import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { commands, run } from '@/ipc/commands';
import type { Rect } from '@/ipc/types';

/** Room for shadows and focus rings, which the region would cut off. */
const BLEED = 2;

/**
 * Makes only the given areas interactive; clicks elsewhere reach whatever is
 * behind the window. `null` claims the whole window, which dragging needs so
 * the pointer cannot leave it.
 */
export function useHitRects(rects: Rect[] | null): void {
  const signature = JSON.stringify(rects?.map(withBleed) ?? null);
  useEffect(() => {
    run(commands.setHitRegion(JSON.parse(signature) as Rect[] | null));
  }, [signature]);
}

/** Like `useHitRects`, but follows elements as they resize. */
export function useHitRegion(
  elements: readonly RefObject<HTMLElement | null>[],
  { full = false, key }: { full?: boolean; key?: unknown } = {},
): void {
  const sent = useRef('');

  useLayoutEffect(() => {
    const send = () => {
      const rects = full
        ? null
        : elements.flatMap(({ current }) =>
            current?.isConnected ? [withBleed(current.getBoundingClientRect())] : [],
          );
      const signature = JSON.stringify(rects);
      if (signature === sent.current) return;
      sent.current = signature;
      run(commands.setHitRegion(rects));
    };
    send();
    const observer = new ResizeObserver(send);
    for (const { current } of elements) if (current) observer.observe(current);
    window.addEventListener('resize', send);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', send);
    };
  }, [elements, full, key]);
}

function withBleed({ x, y, width, height }: Rect): Rect {
  return {
    x: Math.floor(x) - BLEED,
    y: Math.floor(y) - BLEED,
    width: Math.ceil(width) + BLEED * 2,
    height: Math.ceil(height) + BLEED * 2,
  };
}
