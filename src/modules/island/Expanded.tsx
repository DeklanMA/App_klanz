import { Reorder } from 'framer-motion';
import { useRef, type WheelEvent } from 'react';
import { useClock } from '@/hooks/useClock';
import type {
  Download,
  IslandDesign,
  Media,
  Notification,
  QuickAction,
  TabId,
  Volume,
} from '@/ipc/types';
import { cx } from '@/lib/cx';
import type { CalendarEvent } from '@/lib/ics';
import { ClipboardPanel } from './ClipboardPanel';
import { ConvertPanel } from './ConvertPanel';
import { FocusPanel } from './FocusPanel';
import { LyricsPanel } from './LyricsPanel';
import { MediaPlayer } from './MediaPlayer';
import { ActionGrid, DownloadList, NotificationList } from './panels';
import { PrayerPanel } from './PrayerPanel';
import { ShelfPanel } from './ShelfPanel';
import { TABS } from './tabs';
import type { Lyrics } from './useLyrics';
import { VolumeBar } from './VolumeBar';
import { WeekPanel } from './WeekPanel';
import { WellnessPanel } from './WellnessPanel';

/** More tabs than this leave no room for the name of the selected one. */
const MAX_NAMED = 6;
const SWIPE = 24;
const SWIPE_PAUSE = 350;

interface Props {
  design: IslandDesign;
  tabs: TabId[];
  tab: TabId | undefined;
  onSelectTab: (tab: TabId) => void;
  onReorderTabs: (order: TabId[]) => void;
  media: Media | null;
  downloads: Download[];
  notifications: Notification[];
  actions: QuickAction[];
  events: CalendarEvent[];
  showStats: boolean;
  showClock: boolean;
  /** Present while it is being changed. */
  volume: Volume | null;
  /** Present while lyrics are turned on. */
  lyrics: Lyrics | null;
  onToggleLyrics: () => void;
  /** Pictures waiting to be converted. */
  pictures: string[];
  onChangePictures: (paths: string[]) => void;
  onDone: () => void;
}

export function Expanded({ tab, tabs, media, downloads, notifications, lyrics, ...props }: Props) {
  const { time, period } = useClock();
  const singing = tab === 'media' && media && lyrics;
  const swipe = useSwipe((step) => {
    const next = tabs[tabs.findIndex((id) => id === tab) + step];
    if (next) props.onSelectTab(next);
  });
  const counts: Partial<Record<TabId, number>> = {
    notifications: notifications.length,
    downloads: downloads.length,
  };

  return (
    <div className="flex h-full px-6 pt-4 pb-4" onWheel={swipe}>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mb-3 flex items-center gap-4">
          <Reorder.Group
            as="nav"
            axis="x"
            values={tabs}
            onReorder={props.onReorderTabs}
            className={cx(
              'flex shrink-0 items-center',
              props.design === 'classic'
                ? 'rounded-full border border-white/8 bg-white/6 p-0.5'
                : '-ml-1.5 gap-0.5',
            )}
          >
            {tabs.map((id) => (
              <Reorder.Item as="span" key={id} value={id} className="relative">
                <TabButton
                  id={id}
                  design={props.design}
                  named={tabs.length <= MAX_NAMED}
                  count={counts[id] ?? 0}
                  selected={id === tab}
                  onClick={() => props.onSelectTab(id)}
                />
              </Reorder.Item>
            ))}
          </Reorder.Group>
          {props.volume && <VolumeBar volume={props.volume} className="min-w-0 flex-1" />}
        </div>
        <div className="min-h-0 flex-1">
          {tab === 'media' && (
            <MediaPlayer
              media={media}
              showsLyrics={lyrics !== null}
              onToggleLyrics={props.onToggleLyrics}
            />
          )}
          {tab === 'shelf' && <ShelfPanel />}
          {tab === 'focus' && <FocusPanel />}
          {tab === 'clipboard' && <ClipboardPanel />}
          {tab === 'notifications' && <NotificationList notifications={notifications} />}
          {tab === 'downloads' && <DownloadList downloads={downloads} />}
          {tab === 'actions' && <ActionGrid actions={props.actions} onDone={props.onDone} />}
          {tab === 'prayer' && <PrayerPanel />}
          {tab === 'convert' && (
            <ConvertPanel paths={props.pictures} onChange={props.onChangePictures} />
          )}
          {tab === 'wellness' && <WellnessPanel />}
        </div>
      </div>
      <hr
        className={cx(
          'mx-4 h-full w-px border-0',
          props.design === 'classic' ? 'bg-white/10' : 'bg-white/6',
        )}
      />
      <div className={cx('shrink-0', singing ? 'w-84' : 'w-60')}>
        {singing ? (
          <LyricsPanel media={media} lyrics={lyrics} onClose={props.onToggleLyrics} />
        ) : (
          <div className="flex h-full flex-col">
            {props.showClock && (
              <p className="mb-1 text-right font-bold tabular-nums">
                {time} {period}
              </p>
            )}
            <div className="min-h-0 flex-1">
              <WeekPanel showStats={props.showStats} events={props.events} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Two fingers sideways on a touchpad go to the next or previous tab. */
function useSwipe(onStep: (step: -1 | 1) => void) {
  const last = useRef(0);
  return ({ deltaX, deltaY, timeStamp }: WheelEvent) => {
    if (Math.abs(deltaX) < SWIPE || Math.abs(deltaX) < Math.abs(deltaY)) return;
    // One swipe is a long series of events.
    if (timeStamp - last.current < SWIPE_PAUSE) return;
    last.current = timeStamp;
    onStep(deltaX > 0 ? 1 : -1);
  };
}

interface TabButtonProps {
  id: TabId;
  design: IslandDesign;
  named: boolean;
  count: number;
  selected: boolean;
  onClick: () => void;
}

function TabButton({ id, design, named, count, selected, onClick }: TabButtonProps) {
  const { label, icon: Icon } = TABS[id];
  const classic = design === 'classic';
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      title={label}
      className={cx(
        'relative flex h-6.5 items-center gap-1.5 rounded-full text-xs font-semibold transition-colors',
        named ? 'px-3' : 'px-2.5',
        selected ? (classic ? 'bg-white/20' : 'bg-white/12') : 'text-white/60 hover:text-white',
      )}
      onClick={onClick}
    >
      <Icon className="size-3.5" />
      {classic && named && selected && label}
      {count > 0 && (
        <span className="absolute -top-1 -right-0.5 rounded-full bg-accent px-1 text-[9px] leading-3.5 text-on-accent">
          {count > 9 ? '9+' : count}
        </span>
      )}
      {!classic && selected && (
        <span className="absolute inset-x-0 -bottom-0.5 mx-auto h-0.5 w-2 rounded-full bg-accent" />
      )}
    </button>
  );
}
