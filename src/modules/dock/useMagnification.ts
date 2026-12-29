import { useSpring, useTransform, type MotionValue } from 'framer-motion';
import type { RefObject } from 'react';

/** Pointer coordinate used while the pointer is away from the dock. */
export const AWAY = Number.POSITIVE_INFINITY;

/** How far the effect reaches, in icon widths. */
const REACH = 2.6;

/** An icon's size, growing smoothly as the pointer approaches its centre. */
export function useMagnification(
  ref: RefObject<HTMLElement | null>,
  pointer: MotionValue<number>,
  { size, scale, vertical }: { size: number; scale: number; vertical: boolean },
): MotionValue<number> {
  const target = useTransform(pointer, (position) => {
    const bounds = ref.current?.getBoundingClientRect();
    if (!bounds || !Number.isFinite(position)) return size;
    const center = vertical ? bounds.y + bounds.height / 2 : bounds.x + bounds.width / 2;
    const distance = Math.min(Math.abs(position - center) / (size * REACH), 1);
    return size * (1 + (scale - 1) * Math.cos((distance * Math.PI) / 2) ** 2);
  });
  return useSpring(target, { mass: 0.1, stiffness: 220, damping: 16 });
}
