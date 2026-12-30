import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { AnimatePresence, motion, Reorder, useMotionValue } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAutoHide } from '@/hooks/useAutoHide';
import { useFeed } from '@/hooks/useFeed';
import { useHitRegion } from '@/hooks/useHitRegion';
import { useNotifications } from '@/hooks/useNotifications';
import { useTucked } from '@/hooks/useTucked';
import { useWindowOrigin } from '@/hooks/useWindowOrigin';
import { commands, run } from '@/ipc/commands';
import { on } from '@/ipc/events';
import type { Desktop, DockAlignment, DockPosition } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { updateSettings, useSettings } from '@/settings/store';
import { DockIcon } from './DockIcon';
import { DockPreview } from './DockPreview';
import { buildEntries, countUnread, pinPaths, type DockEntry } from './items';
import { LauncherIcon } from './LauncherIcon';
import { openDockMenu, openEntryMenu } from './menu';
import { Panel } from './panels/Panel';
import { usePanel } from './panels/usePanel';
import { StatusArea } from './StatusArea';
import { AWAY } from './useMagnification';
import { usePreview } from './usePreview';

const PADDING = 9;
/** Room above magnified icons for their name. */
const LABEL_ROOM = 44;
const NO_APPS: Desktop = { apps: [] };

const LAUNCHER: DockEntry = { id: 'klanz:spotlight', name: 'Search', windows: [] };
const PLACES: DockEntry[] = [
  { id: 'shell:Downloads', name: 'Downloads', windows: [] },
  { id: 'shell:RecycleBinFolder', name: 'Recycle Bin', windows: [] },
];

const onDesktop = (handler: (desktop: Desktop) => void) => on('desktop:changed', handler);

const EDGE: Record<DockPosition, string> = {
  bottom: 'flex-row items-end',
  left: 'flex-col items-start',
  right: 'flex-col items-end',
};

const ALIGN: Record<DockAlignment, string> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
};

const TRIGGER: Record<DockPosition, string> = {
  bottom: 'inset-x-0 bottom-0',
  left: 'inset-y-0 left-0',
  right: 'inset-y-0 right-0',
};

const MARGIN = { bottom: 'marginBottom', left: 'marginLeft', right: 'marginRight' } as const;
/** The side of the panel that magnified icons grow towards. */
const INNER_SIDE = { bottom: 'top', left: 'right', right: 'left' } as const;

export default function Dock() {
  const dock = useSettings((settings) => settings.dock);
  const { position, alignment, iconSize, iconGap, edgeGap, magnification, autoHide, pinned } = dock;
  const { apps } = useFeed(commands.getDesktop, onDesktop, NO_APPS);
  const entries = useMemo(
    () => buildEntries(pinned, apps, dock.showRunning),
    [pinned, apps, dock.showRunning],
  );

  const vertical = position !== 'bottom';
  const pointer = useMotionValue(AWAY);
  const [dragging, setDragging] = useState(false);
  const dragged = useRef(false);
  const preview = usePreview();
  const { panel: openPanel, ...panels } = usePanel();
  const notifications = useNotifications();
  const previewed =
    dragging || openPanel
      ? undefined
      : [...entries.pinned, ...entries.unpinned].find(
          ({ id, windows }) => id === preview.target?.id && windows.length > 0,
        );
  const panel = useRef<HTMLElement>(null);
  const overflow = useRef<HTMLDivElement>(null);
  const gap = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLDivElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const areas = useMemo(() => [panel, popup, popover, trigger], []);
  const tucks = useTucked();
  const { hovered, hidden, enter, leave } = useAutoHide(
    tucks,
    dragging || !!previewed || !!openPanel,
    areas,
  );
  const { release } = preview;
  useEffect(() => {
    if (hovered) return;
    pointer.set(AWAY);
    release();
  }, [hovered, pointer, release]);
  const thickness = iconSize + PADDING * 2;
  const reach = edgeGap + PADDING + iconSize * magnification;
  const margin = hidden ? -thickness - 2 : edgeGap;
  /** Where the last movement ended; until then the dock is on its way. */
  const [settled, setSettled] = useState(margin);

  // A closing panel leaves after its successor arrived, and must not clear it.
  const trackPopover = useCallback((element: HTMLDivElement | null) => {
    if (element) popover.current = element;
  }, []);
  const [closings, setClosings] = useState(0);
  const targets = useMemo(
    () =>
      hidden
        ? [trigger]
        : [
            panel,
            popup,
            popover,
            ...(hovered ? [overflow] : []),
            // Lets the pointer rest at the edge or cross the gap to the icons.
            ...(tucks ? [trigger, gap] : []),
          ],
    [hidden, hovered, tucks],
  );
  useWindowOrigin();
  useHitRegion(targets, {
    full: dragging || margin !== settled,
    key: `${position} ${alignment} ${previewed?.id} ${openPanel?.id} ${openPanel?.center} ${closings}`,
  });
  usePinOnDrop();

  const icon = { pointer, position, size: iconSize, scale: magnification };

  const appIcon = (entry: DockEntry) => ({
    ...icon,
    entry,
    unread: countUnread(entry, notifications),
    onHover: (center: number) =>
      entry.windows.length > 0 ? preview.open({ id: entry.id, center }) : preview.close(),
    onMenu: () => {
      preview.close();
      openEntryMenu(entry, pinned);
    },
  });

  return (
    <div className={cx('flex h-full overflow-hidden', EDGE[position], ALIGN[alignment])}>
      <div
        ref={trigger}
        className={cx('fixed', TRIGGER[position])}
        style={{ [vertical ? 'width' : 'height']: 2 }}
        onPointerEnter={enter}
        onPointerLeave={leave}
      />
      {previewed && preview.target && (
        <DockPreview
          key={previewed.id}
          ref={popup}
          entry={previewed}
          center={preview.target.center}
          offset={reach + 8}
          position={position}
          onEnter={() => {
            preview.hold();
            enter();
          }}
          onLeave={() => {
            preview.release();
            leave();
          }}
          onClose={preview.close}
        />
      )}
      <AnimatePresence onExitComplete={() => setClosings((count) => count + 1)}>
        {openPanel && !vertical && (
          <Panel
            key={openPanel.id}
            ref={trackPopover}
            panel={openPanel}
            offset={thickness + edgeGap + 6}
            close={panels.close}
            show={panels.show}
          />
        )}
      </AnimatePresence>
      <motion.nav
        ref={panel}
        aria-label="Dock"
        className={cx(
          'glass-frost relative flex shrink-0 rounded-[22px]',
          vertical ? 'my-2 flex-col' : 'mx-2',
          position === 'left' ? 'items-start' : 'items-end',
        )}
        style={{
          [vertical ? 'width' : 'height']: thickness,
          padding: PADDING,
          gap: Math.max(PADDING, iconGap),
        }}
        initial={false}
        // A margin, not a transform: see the note on `glass`.
        animate={{ [MARGIN[position]]: margin }}
        transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
        onAnimationComplete={() => setSettled(margin)}
        onPointerEnter={enter}
        onPointerLeave={() => {
          pointer.set(AWAY);
          preview.release();
          leave();
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          openDockMenu(autoHide);
        }}
      >
        {tucks && (
          <div
            ref={gap}
            className={cx('absolute', vertical ? 'inset-y-0' : 'inset-x-0')}
            style={{ [INNER_SIDE[position]]: '100%', [vertical ? 'width' : 'height']: edgeGap }}
          />
        )}
        {/* Never painted or hit; it only measures where icons can grow. */}
        <div
          ref={overflow}
          className="pointer-events-none absolute inset-0"
          style={{ [INNER_SIDE[position]]: thickness - reach - LABEL_ROOM }}
        />
        <div
          className={cx(
            'flex',
            vertical ? 'flex-col' : 'flex-row',
            position === 'left' ? 'items-start' : 'items-end',
          )}
          style={{ gap: iconGap }}
          onPointerMove={(event) => {
            // Icons that change size while being sorted would jump around.
            if (!dragging) pointer.set(vertical ? event.clientY : event.clientX);
          }}
          onPointerLeave={() => pointer.set(AWAY)}
          onPointerDown={panels.close}
        >
          <DockIcon
            {...icon}
            entry={LAUNCHER}
            onHover={preview.close}
            onOpen={() => run(commands.runAction(LAUNCHER.id))}
          >
            <LauncherIcon />
          </DockIcon>
          <Reorder.Group
            axis={vertical ? 'y' : 'x'}
            values={pinned}
            onReorder={(order) => updateSettings({ dock: { pinned: order } })}
            className={cx(
              'flex',
              vertical ? 'flex-col' : 'flex-row',
              position === 'left' ? 'items-start' : 'items-end',
            )}
            style={{ gap: iconGap }}
          >
            {entries.pinned.map((entry, index) => (
              <Reorder.Item
                key={entry.id}
                value={pinned[index]}
                className="relative"
                onPointerDown={() => {
                  dragged.current = false;
                }}
                onDragStart={() => {
                  dragged.current = true;
                  pointer.set(AWAY);
                  preview.close();
                  setDragging(true);
                }}
                onDragEnd={() => setDragging(false)}
              >
                <DockIcon {...appIcon(entry)} wasDragged={() => dragged.current} />
              </Reorder.Item>
            ))}
          </Reorder.Group>
          {entries.unpinned.map((entry) => (
            <DockIcon key={entry.id} {...appIcon(entry)} />
          ))}
          <Divider vertical={vertical} />
          {PLACES.map((entry) => (
            <DockIcon key={entry.id} {...icon} entry={entry} onHover={preview.close} />
          ))}
        </div>
        {dock.showStatus && !vertical && (
          <div className="flex h-full items-center gap-3" onPointerEnter={preview.release}>
            <Divider vertical={false} />
            <StatusArea open={openPanel?.id} onToggle={panels.toggle} />
          </div>
        )}
      </motion.nav>
    </div>
  );
}

function Divider({ vertical }: { vertical: boolean }) {
  return (
    <hr
      className={cx(
        'shrink-0 self-center border-0 bg-white/25',
        vertical ? 'h-px w-3/4' : 'h-8 w-px',
      )}
    />
  );
}

/** Files dropped from Explorer are added to the dock. */
function usePinOnDrop(): void {
  const pinned = useSettings((settings) => settings.dock.pinned);

  useEffect(() => {
    const stop = getCurrentWebviewWindow().onDragDropEvent(({ payload }) => {
      if (payload.type === 'drop' && payload.paths.length > 0) {
        updateSettings({ dock: { pinned: pinPaths(pinned, payload.paths) } });
      }
    });
    return () => void stop.then((unlisten) => unlisten());
  }, [pinned]);
}
