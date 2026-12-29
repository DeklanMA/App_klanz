import { motion } from 'framer-motion';
import { useLayoutEffect, useRef, useState, type RefCallback } from 'react';
import { useSettings } from '@/settings/store';
import { CalendarPanel } from './CalendarPanel';
import { ControlCenter } from './ControlCenter';
import { MonitorPanel } from './MonitorPanel';
import { SoundPanel } from './SoundPanel';
import { SpacesPanel } from './SpacesPanel';
import { TrayPanel } from './TrayPanel';
import type { OpenPanel, PanelId } from './usePanel';
import { WifiPanel } from './WifiPanel';

const MARGIN = 8;

const PANELS = {
  tray: TrayPanel,
  wifi: WifiPanel,
  sound: SoundPanel,
  control: ControlCenter,
  calendar: CalendarPanel,
  monitor: MonitorPanel,
  spaces: SpacesPanel,
} satisfies Record<PanelId, unknown>;

interface Props {
  /** Covers the panel's final place, whatever the animation is doing. */
  ref: RefCallback<HTMLDivElement>;
  panel: OpenPanel;
  /** Distance from the bottom of the screen. */
  offset: number;
  close: () => void;
  show: (panel: PanelId) => void;
}

/** Grows out of its button in the dock. */
export function Panel({ ref, panel, offset, close, show }: Props) {
  const content = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // Glass that shows a blurred wallpaper cannot be transformed.
  const frosted = useSettings((settings) => settings.appearance.blur > 0);
  const Content = PANELS[panel.id];

  useLayoutEffect(() => setWidth(content.current?.offsetWidth ?? 0), [panel.id]);

  const left = Math.max(
    MARGIN,
    Math.min(panel.center - width / 2, window.innerWidth - width - MARGIN),
  );
  const tucked = frosted ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 14 };

  return (
    <div ref={ref} className="fixed z-10" style={{ left, bottom: offset }}>
      <motion.div
        ref={content}
        role="dialog"
        className="glass-panel rounded-[20px] text-white will-change-transform text-shadow-2xs"
        style={{ transformOrigin: `${panel.center - left}px 100%` }}
        initial={tucked}
        animate={frosted ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
        exit={{ ...tucked, transition: { duration: 0.13, ease: 'easeIn' } }}
        transition={{ type: 'spring', stiffness: 520, damping: 34, mass: 0.8 }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <Content close={close} show={show} />
      </motion.div>
    </div>
  );
}
