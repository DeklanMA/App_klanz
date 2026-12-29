import { X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { commands, run } from '@/ipc/commands';
import type { DockPosition, WindowDetails } from '@/ipc/types';
import { AppIcon } from '@/ui/AppIcon';
import type { DockEntry } from './items';

export const PREVIEW_WIDTH = 236;
const PREVIEW_HEIGHT = 190;
const MAX_WINDOWS = 6;

interface Props {
  ref: RefObject<HTMLDivElement | null>;
  entry: DockEntry;
  /** Centre of the icon along the dock. */
  center: number;
  /** Distance from the screen edge, clear of magnified icons. */
  offset: number;
  position: DockPosition;
  onEnter: () => void;
  onLeave: () => void;
  onClose: () => void;
}

/** Live previews of an app's windows, next to its dock icon. */
export function DockPreview({ ref, entry, center, offset, position, ...events }: Props) {
  const windows = useWindowDetails(entry.windows);
  const frames = useRef(new Map<number, HTMLElement>());
  const vertical = position !== 'bottom';

  // The compositor draws the previews over the empty frames laid out here.
  useLayoutEffect(() => {
    const items = windows.flatMap(({ handle, minimized }) => {
      const frame = frames.current.get(handle);
      if (!frame || minimized) return [];
      const { x, y, width, height } = frame.getBoundingClientRect();
      return [{ handle, x, y, width, height }];
    });
    run(commands.showPreviews(items));
  }, [windows, center, offset, position]);
  useEffect(() => () => run(commands.showPreviews([])), []);

  if (windows.length === 0) return null;
  const columns = vertical ? 1 : windows.length;
  const length = vertical ? PREVIEW_HEIGHT * windows.length : PREVIEW_WIDTH * columns;
  const available = vertical ? window.innerHeight : window.innerWidth;
  const start = Math.max(8, Math.min(center - length / 2, available - length - 8));

  return (
    <div
      ref={ref}
      className="glass-panel fixed flex rounded-2xl text-white"
      style={{
        flexDirection: vertical ? 'column' : 'row',
        [vertical ? 'top' : 'left']: start,
        [position]: offset,
      }}
      onPointerEnter={events.onEnter}
      onPointerLeave={events.onLeave}
    >
      {windows.map(({ handle, title, minimized }) => (
        <div
          key={handle}
          className="group relative p-3"
          style={{ width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT }}
        >
          <button
            type="button"
            className="flex size-full flex-col text-left"
            onClick={() => {
              run(commands.activateWindows([handle]));
              events.onClose();
            }}
          >
            <span className="mb-2.5 flex h-5 w-full items-center gap-2 pr-6">
              <AppIcon id={entry.id} className="size-4 shrink-0" />
              <span className="truncate text-xs font-semibold">{title}</span>
            </span>
            <span
              ref={(element) => {
                if (element) frames.current.set(handle, element);
                else frames.current.delete(handle);
              }}
              className="grid min-h-0 w-full flex-1 place-content-center justify-items-center gap-2 rounded-md bg-black/60 text-[11px] text-white/70"
            >
              {minimized && (
                <>
                  <AppIcon id={entry.id} className="size-8" />
                  Minimised
                </>
              )}
            </span>
          </button>
          <button
            type="button"
            aria-label={`Close ${title}`}
            className="absolute top-3 right-3 grid size-5 place-items-center rounded-full opacity-0 group-hover:opacity-100 hover:bg-red-500"
            onClick={() => {
              run(commands.closeWindows([handle]));
              events.onClose();
            }}
          >
            <X className="size-3" />
          </button>
        </div>
      ))}
    </div>
  );
}

const NO_WINDOWS: WindowDetails[] = [];

function useWindowDetails(handles: number[]): WindowDetails[] {
  const [windows, setWindows] = useState(NO_WINDOWS);
  // Focus changes reorder the handles; previews should stay put.
  const key = handles.toSorted((a, b) => a - b).join();

  useEffect(() => {
    let current = true;
    const wanted = key.split(',').slice(0, MAX_WINDOWS).map(Number);
    run(
      commands.describeWindows(wanted).then((details) => {
        if (current) setWindows(details);
      }),
    );
    return () => {
      current = false;
    };
  }, [key]);

  return windows;
}
