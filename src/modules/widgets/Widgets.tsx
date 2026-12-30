import { useState } from 'react';
import { useHitRects } from '@/hooks/useHitRegion';
import { useMetricsSubscription } from '@/hooks/useMetrics';
import { useWindowOrigin } from '@/hooks/useWindowOrigin';
import { useWindowSize } from '@/hooks/useWindowSize';
import type { Rect, WidgetKind } from '@/ipc/types';
import { updateSettings, useSettings } from '@/settings/store';
import { moved } from './geometry';
import { widgetKinds } from './kinds';
import { WidgetFrame } from './WidgetFrame';

const STILL = { x: 0, y: 0 };

export default function Widgets() {
  const { items, locked } = useSettings((settings) => settings.widgets);
  const screen = useWindowSize();
  const [dragging, setDragging] = useState(false);

  const visible = items
    .filter(({ enabled }) => enabled)
    .map(({ kind, style, x, y, width, height }) => ({
      kind,
      style,
      // The layout may come from a larger screen.
      rect: moved({ x, y, width, height }, STILL, screen),
    }));

  useWindowOrigin();
  useHitRects(dragging ? null : visible.map(({ rect }) => rect));
  useMetricsSubscription(visible.some(({ kind }) => widgetKinds[kind].usesMetrics));

  const commit = (kind: WidgetKind, rect: Rect) =>
    updateSettings({
      widgets: { items: items.map((item) => (item.kind === kind ? { ...item, ...rect } : item)) },
    });

  return visible.map(({ kind, style, rect }) => (
    <WidgetFrame
      key={kind}
      kind={kind}
      style={style}
      rect={rect}
      locked={locked}
      onDragChange={setDragging}
      onCommit={(next) => commit(kind, next)}
    />
  ));
}
