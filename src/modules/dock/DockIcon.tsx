import { motion, useAnimationControls, type MotionValue } from 'framer-motion';
import { useRef, useState, type ReactNode } from 'react';
import { commands, run } from '@/ipc/commands';
import type { DockPosition } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { IconTile } from '@/ui/IconTile';
import type { DockEntry } from './items';
import { useMagnification } from './useMagnification';

export interface DockIconProps {
  entry: DockEntry;
  pointer: MotionValue<number>;
  position: DockPosition;
  size: number;
  scale: number;
  /** Replaces the default of opening or focusing the app. */
  onOpen?: () => void;
  /** Right click; without it the dock's own menu opens. */
  onMenu?: () => void;
  /** Called with the icon's centre along the dock. */
  onHover: (center: number) => void;
  /** Asked at click time, since a drag also ends in a click. */
  wasDragged?: () => boolean;
  /** Shown as a badge unless zero. */
  unread?: number;
  /** Replaces the app's icon. */
  children?: ReactNode;
}

const MAX_DOTS = 3;

const LABEL_SIDE: Record<DockPosition, string> = {
  bottom: 'bottom-full mb-3 left-1/2 -translate-x-1/2',
  left: 'left-full ml-3 top-1/2 -translate-y-1/2',
  right: 'right-full mr-3 top-1/2 -translate-y-1/2',
};

const DOT_SIDE: Record<DockPosition, string> = {
  bottom: '-bottom-1.5 inset-x-0 flex-row',
  left: '-left-1.5 inset-y-0 flex-col',
  right: '-right-1.5 inset-y-0 flex-col',
};

const BOUNCE: Record<DockPosition, { x?: number[]; y?: number[] }> = {
  bottom: { y: [0, -18, 0, -8, 0] },
  left: { x: [0, 18, 0, 8, 0] },
  right: { x: [0, -18, 0, -8, 0] },
};

export function DockIcon({ entry, pointer, position, size, scale, ...props }: DockIconProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState(false);
  const bounce = useAnimationControls();
  const vertical = position !== 'bottom';
  const length = useMagnification(ref, pointer, { size, scale, vertical });
  const isRunning = entry.windows.length > 0;

  const open = () => {
    if (props.wasDragged?.()) return;
    if (props.onOpen) {
      props.onOpen();
    } else if (isRunning) {
      run(commands.activateWindows(entry.windows));
    } else {
      void bounce.start({ ...BOUNCE[position], transition: { duration: 0.7 } });
      run(commands.openItem(entry.id));
    }
  };

  return (
    <motion.button
      ref={ref}
      type="button"
      aria-label={entry.name}
      className="relative block shrink-0"
      style={{ width: length, height: length }}
      onClick={open}
      onPointerEnter={(event) => {
        setHovered(true);
        const { x, y, width, height } = event.currentTarget.getBoundingClientRect();
        props.onHover(vertical ? y + height / 2 : x + width / 2);
      }}
      onPointerLeave={() => setHovered(false)}
      onContextMenu={(event) => {
        if (!props.onMenu) return;
        event.preventDefault();
        event.stopPropagation();
        props.onMenu();
      }}
    >
      <motion.span className="block size-full active:brightness-75" animate={bounce}>
        {props.children ?? <IconTile id={entry.id} className="size-full" />}
      </motion.span>
      {!!props.unread && (
        <span className="pointer-events-none absolute -top-1.5 -right-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-[#ff3b30] px-1 text-[10px] font-bold text-white shadow-md">
          {props.unread > 99 ? '99+' : props.unread}
        </span>
      )}
      {isRunning && (
        <span
          className={cx('absolute flex items-center justify-center gap-0.75', DOT_SIDE[position])}
        >
          {entry.windows.slice(0, MAX_DOTS).map((handle) => (
            <span key={handle} className="size-1 rounded-full bg-white shadow-sm" />
          ))}
        </span>
      )}
      {/* Running apps show their window previews instead. */}
      {hovered && !isRunning && (
        <span
          className={cx(
            'pointer-events-none absolute z-10 rounded-lg border border-line bg-raised px-2.5 py-1 text-xs whitespace-nowrap',
            LABEL_SIDE[position],
          )}
        >
          {entry.name}
        </span>
      )}
    </motion.button>
  );
}
