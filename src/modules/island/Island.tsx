import { getCurrentWindow } from '@tauri-apps/api/window';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useAutoHide } from '@/hooks/useAutoHide';
import { useAllEvents } from '@/hooks/useCalendar';
import { useHitRegion } from '@/hooks/useHitRegion';
import { useMetricsSubscription } from '@/hooks/useMetrics';
import { useTucked } from '@/hooks/useTucked';
import { commands, run } from '@/ipc/commands';
import type { IdleLayout, TabId } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { updateSettings, useSettings } from '@/settings/store';
import { pickActivity, type Activity } from './activity';
import { Collapsed } from './Collapsed';
import { Expanded } from './Expanded';
import { addPaths, isPicture, useFileDrop } from './files';
import { idleWidth, usesMetrics } from './IdleView';
import { dismissNotice, useNotice } from './notices';
import { reorderVisible } from './tabs';
import { useActivity } from './useActivity';
import { useArtworkColor } from './useArtworkColor';
import { useLyrics } from './useLyrics';
import { useReminders } from './useReminders';
import { useShownVolume } from './useShownVolume';

const CLOSE_DELAY = 300;

interface Size {
  width: number;
  height: number;
}

const COLLAPSED: Record<Exclude<Activity['kind'], 'idle'>, Size> = {
  volume: { width: 270, height: 42 },
  notice: { width: 340, height: 64 },
  media: { width: 172, height: 42 },
  downloads: { width: 300, height: 40 },
  notification: { width: 360, height: 76 },
  focus: { width: 150, height: 38 },
};
const IDLE_HEIGHT = 36;
const SINGING = { width: 446, height: 54 };
const EXPANDED = { width: 728, height: 236 };
const WITH_LYRICS = { width: 806, height: 240 };

/** Between the edge and a floating island; the backend uses the same. */
const GAP = 8;
/** Room below the notch for its shadow. */
const SHADOW = 14;
const NOTCH_CORNER = 24;

export default function Island() {
  const island = useSettings((settings) => settings.island);
  const { showStats, showLyrics, quickActions, tabs, idle } = island;
  const animated = useSettings((settings) => settings.appearance.animations);
  /** Some display was told to keep its edges free at all times. */
  const tucksEverything = useSettings((settings) => settings.displays.autoHide.length > 0);
  const timer = useSettings((settings) => settings.focus.timer);
  const shelf = useSettings((settings) => settings.shelf.files);
  const { media, downloads, notification, history, dismiss } = useActivity();
  const notice = useNotice((state) => state.notice);
  const volume = useShownVolume();
  const activity = pickActivity({ volume, notice, notification, downloads, media, timer });
  const { expanded, open, close, hold, release } = useExpansion();
  const lyrics = useLyrics(showLyrics ? media : null);
  const cover = useArtworkColor(media?.artwork ?? null) ?? 'rgb(255 255 255 / 0.7)';
  useMetricsSubscription(usesMetrics(idle) || (expanded && showStats));

  const events = useAllEvents();
  useReminders(events, getCurrentWindow().label === 'island');

  const visible = tabs
    .filter(({ id, enabled }) => enabled && (id !== 'media' || island.showMedia))
    .map(({ id }) => id);
  const [selected, setSelected] = useState<TabId | null>(null);
  const tab = selected && visible.includes(selected) ? selected : visible[0];

  const [pictures, setPictures] = useState<string[]>([]);
  const converting = expanded && tab === 'convert';
  useFileDrop({
    onEnter: () => {
      hold();
      if (!converting && visible.includes('shelf')) setSelected('shelf');
      open();
    },
    onLeave: release,
    onDrop: (paths) => {
      if (converting) setPictures(addPaths(pictures, paths.filter(isPicture)));
      else if (visible.includes('shelf')) {
        updateSettings({ shelf: { files: addPaths(shelf, paths) } });
      }
    },
  });

  const urgent =
    activity.kind === 'volume' || activity.kind === 'notice' || activity.kind === 'notification';
  // Lyrics are there to be read along, so they outweigh a window in the way.
  const singing =
    island.hiding === 'smart' &&
    !tucksEverything &&
    showLyrics &&
    activity.kind === 'media' &&
    activity.media.playing &&
    (lyrics.state.status === 'ready' || lyrics.state.status === 'loading');
  const body = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLDivElement>(null);
  const areas = useMemo(() => [body, trigger], []);
  const { hidden, enter, leave } = useAutoHide(useTucked(), expanded || urgent || singing, areas);
  const [away, setAway] = useState(false);

  // While it slides, the island keeps its place in the region: see `body`.
  const targets = useMemo(() => [hidden && away ? trigger : body], [hidden, away]);
  useHitRegion(targets, { key: `${island.scale} ${island.style}` });

  const floating = island.style === 'island';
  const horizon = island.design === 'horizon';
  const openSize = showLyrics && media && tab === 'media' ? WITH_LYRICS : EXPANDED;
  const size = expanded ? openSize : closedSize(activity, idle, showLyrics);
  const corner = expanded ? 30 : Math.min(size.height / 2, floating ? Infinity : NOTCH_CORNER);
  const seconds = (milliseconds: number) => (animated ? milliseconds / 1000 : 0);

  return (
    <div className="flex justify-center" style={{ zoom: island.scale / 100 }}>
      <div
        ref={trigger}
        className="fixed top-0 h-0.5 w-52"
        onPointerEnter={enter}
        onPointerLeave={leave}
      />
      {/* Stays in place while its content slides away, as the region follows
          layout and not transforms. The gap belongs to it, so that a pointer
          at the very edge still counts as being on the island. */}
      <div
        ref={body}
        style={floating ? { paddingTop: GAP } : { paddingBottom: SHADOW }}
        onPointerEnter={() => {
          hold();
          enter();
        }}
        onPointerLeave={() => {
          release();
          leave();
        }}
      >
        <motion.div
          className={cx('text-white', !floating && 'notch')}
          style={{ '--tint': horizon ? TINT : cover } as CSSProperties}
          initial={false}
          // No further than needed, or most of the time would pass unseen.
          animate={{ y: hidden ? -(size.height + (floating ? GAP : SHADOW)) : 0 }}
          transition={{ duration: seconds(island.hideDuration), ease: [0.32, 0.72, 0, 1] }}
          onAnimationStart={() => !hidden && setAway(false)}
          onAnimationComplete={() => setAway(hidden)}
        >
          <motion.div
            className={cx('relative overflow-hidden', horizon ? 'island-horizon' : 'island-black')}
            initial={false}
            animate={{
              ...size,
              borderTopLeftRadius: floating ? corner : 0,
              borderTopRightRadius: floating ? corner : 0,
              borderBottomLeftRadius: corner,
              borderBottomRightRadius: corner,
            }}
            transition={
              animated
                ? { type: 'spring', visualDuration: seconds(island.expandDuration), bounce: 0.14 }
                : { duration: 0 }
            }
          >
            {media && !horizon && <div aria-hidden className="notch-glow absolute inset-0" />}
            <AnimatePresence initial={false} mode="popLayout">
              {expanded ? (
                <motion.div key="expanded" className="relative" style={openSize} {...fade}>
                  <Expanded
                    design={island.design}
                    tabs={visible}
                    tab={tab}
                    onSelectTab={setSelected}
                    onReorderTabs={(order) =>
                      updateSettings({ island: { tabs: reorderVisible(tabs, order) } })
                    }
                    media={media}
                    downloads={downloads}
                    notifications={history}
                    actions={quickActions}
                    events={events}
                    showStats={showStats}
                    showClock={island.showClock}
                    volume={volume}
                    lyrics={showLyrics ? lyrics : null}
                    onToggleLyrics={() => updateSettings({ island: { showLyrics: !showLyrics } })}
                    pictures={pictures}
                    onChangePictures={setPictures}
                    onDone={close}
                  />
                </motion.div>
              ) : (
                <motion.button
                  key={activity.kind}
                  type="button"
                  aria-label="Expand island"
                  className="relative block size-full text-left"
                  onWheel={({ deltaY }) => {
                    if (deltaY !== 0) run(commands.nudgeVolume(deltaY < 0 ? 2 : -2));
                  }}
                  onClick={() => {
                    // The island opens where it matters.
                    setSelected(TAB_OF[activity.kind] ?? null);
                    dismiss();
                    dismissNotice();
                    open();
                  }}
                  {...fade}
                >
                  <Collapsed
                    shape={{ ...size, corner }}
                    activity={activity}
                    idle={idle}
                    lyrics={showLyrics ? lyrics : null}
                  />
                </motion.button>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

const TINT = 'color-mix(in srgb, var(--accent) 70%, white)';

const TAB_OF: Partial<Record<Activity['kind'], TabId>> = {
  notification: 'notifications',
  downloads: 'downloads',
  focus: 'focus',
};

function closedSize(activity: Activity, idle: IdleLayout, showLyrics: boolean): Size {
  if (activity.kind === 'idle') return { width: idleWidth(idle), height: IDLE_HEIGHT };
  if (activity.kind === 'media' && showLyrics) return SINGING;
  return COLLAPSED[activity.kind];
}

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0, transition: { duration: 0.08 } },
};

/** Closes shortly after the pointer leaves, forgiving brief slips. */
function useExpansion() {
  const [expanded, setExpanded] = useState(false);
  const timer = useRef(0);
  const hold = () => window.clearTimeout(timer.current);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return {
    expanded,
    open: () => setExpanded(true),
    close: () => setExpanded(false),
    hold,
    release: () => {
      hold();
      timer.current = window.setTimeout(() => setExpanded(false), CLOSE_DELAY);
    },
  };
}
