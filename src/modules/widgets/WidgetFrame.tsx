import { useRef, useState, type PointerEvent } from 'react';
import type { Rect } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { moved, resized } from './geometry';
import { styleOf, widgetKinds } from './kinds';
import type { WidgetKind } from '@/ipc/types';

interface Props {
  kind: WidgetKind;
  style: string;
  rect: Rect;
  locked: boolean;
  onDragChange: (dragging: boolean) => void;
  onCommit: (rect: Rect) => void;
}

/** Positions one widget and lets the user drag or resize it. */
export function WidgetFrame({ kind, style, rect, locked, onDragChange, onCommit }: Props) {
  const [draft, setDraft] = useState<Rect | null>(null);
  const drag = useRef<{ x: number; y: number; change: typeof moved } | null>(null);
  const { component: Widget, bare } = styleOf(kind, style);
  const { x, y, width, height } = draft ?? rect;

  const begin = (change: typeof moved, event: PointerEvent) => {
    if (locked || event.button !== 0) return;
    // Buttons inside a widget keep working as buttons.
    if (event.target instanceof Element && event.target.closest('button')) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, change };
    onDragChange(true);
  };

  const update = (event: PointerEvent) => {
    if (!drag.current) return;
    const by = { x: event.clientX - drag.current.x, y: event.clientY - drag.current.y };
    const screen = { width: window.innerWidth, height: window.innerHeight };
    setDraft(drag.current.change(rect, by, screen));
  };

  const finish = () => {
    if (!drag.current) return;
    drag.current = null;
    if (draft) onCommit(draft);
    setDraft(null);
    onDragChange(false);
  };

  const handlers = {
    onPointerMove: update,
    onPointerUp: finish,
    onPointerCancel: finish,
  };

  return (
    <section
      aria-label={widgetKinds[kind].label}
      className={cx(
        'group @container-size absolute overflow-hidden rounded-3xl',
        bare ? !locked && 'hover:bg-white/10' : 'glass',
        draft && 'z-10',
      )}
      style={{ left: x, top: y, width, height }}
      onPointerDown={(event) => begin(moved, event)}
      {...handlers}
    >
      <Widget />
      {!locked && (
        <span
          aria-hidden
          className="absolute right-0 bottom-0 size-7 cursor-nwse-resize opacity-0 transition-opacity group-hover:opacity-100"
          onPointerDown={(event) => begin(resized, event)}
          {...handlers}
        >
          <span className="absolute right-2 bottom-2 size-2.5 rounded-br-lg border-r-2 border-b-2 border-muted" />
        </span>
      )}
    </section>
  );
}
