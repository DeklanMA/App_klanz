import type { Rect } from '@/ipc/types';

const GRID = 10;
/** Matches the backend's validation. */
export const MIN_SIZE = 110;

interface Offset {
  x: number;
  y: number;
}
interface Bounds {
  width: number;
  height: number;
}

const snap = (value: number) => Math.round(value / GRID) * GRID;
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, Math.max(min, max)));

/** Moves by a pointer offset, on the grid and inside the screen. */
export function moved(rect: Rect, by: Offset, screen: Bounds): Rect {
  return {
    ...rect,
    x: clamp(snap(rect.x + by.x), 0, screen.width - rect.width),
    y: clamp(snap(rect.y + by.y), 0, screen.height - rect.height),
  };
}

/** Another size around the same middle. */
export function recentred(rect: Rect, { width, height }: Bounds): Rect {
  return {
    x: Math.max(0, snap(rect.x + (rect.width - width) / 2)),
    y: Math.max(0, snap(rect.y + (rect.height - height) / 2)),
    width,
    height,
  };
}

/** Resizes from the bottom-right corner. */
export function resized(rect: Rect, by: Offset, screen: Bounds): Rect {
  return {
    ...rect,
    width: clamp(snap(rect.width + by.x), MIN_SIZE, screen.width - rect.x),
    height: clamp(snap(rect.height + by.y), MIN_SIZE, screen.height - rect.y),
  };
}
