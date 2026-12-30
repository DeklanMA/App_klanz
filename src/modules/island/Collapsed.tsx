import { ArrowDownToLine, Coffee, Timer } from 'lucide-react';
import { useClock } from '@/hooks/useClock';
import { useNow } from '@/hooks/useNow';
import type { FocusTimer, IdleLayout, Media } from '@/ipc/types';
import { formatDuration, formatRate } from '@/lib/format';
import type { LyricLine } from '@/lib/lyrics';
import { summarizeDownloads, type Activity } from './activity';
import { Artwork } from './Artwork';
import { Equalizer } from './Equalizer';
import { timeLeft } from '@/lib/focusTimer';
import { IdleView } from './IdleView';
import { lowerEdge, type Shape } from './lowerEdge';
import { LyricText } from './LyricText';
import { useCurrentLine, type Lyrics } from './useLyrics';
import { VolumeBar } from './VolumeBar';
import { usePlayback } from './usePlayback';

interface Props {
  shape: Shape;
  activity: Activity;
  idle: IdleLayout;
  /** Replaces the clock while a track plays. */
  lyrics: Lyrics | null;
}

/** The notch's contents while the island is closed. */
export function Collapsed({ shape, activity, idle, lyrics }: Props) {
  switch (activity.kind) {
    case 'volume':
      return <VolumeBar volume={activity.volume} className="h-full px-4" />;
    case 'notice': {
      const { icon: Icon, title, body } = activity.notice;
      return (
        <div className="flex h-full items-center gap-3.5 px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-on-accent">
            <Icon className="size-4.5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{title}</span>
            <span className="block truncate text-xs text-white/70">{body}</span>
          </span>
        </div>
      );
    }
    case 'notification': {
      const { app, title, body } = activity.notification;
      return (
        <div className="flex h-full flex-col justify-center px-6">
          <p className="truncate text-[11px] text-white/55">{app}</p>
          <p className="truncate font-semibold">{title}</p>
          {body && <p className="truncate text-xs text-white/75">{body}</p>}
        </div>
      );
    }
    case 'downloads': {
      const { title, bytesPerSecond } = summarizeDownloads(activity.downloads);
      return (
        <div className="flex h-full items-center gap-2.5 px-4">
          <ArrowDownToLine className="size-4 shrink-0 animate-pulse text-accent" />
          <span className="min-w-0 flex-1 truncate">{title}</span>
          <span className="shrink-0 text-xs text-white/60 tabular-nums">
            {formatRate(bytesPerSecond)}
          </span>
        </div>
      );
    }
    case 'media':
      return lyrics ? (
        <NowSinging shape={shape} media={activity.media} lyrics={lyrics} />
      ) : (
        <NowPlaying shape={shape} media={activity.media} />
      );
    case 'focus':
      return <Countdown timer={activity.timer} />;
    case 'idle':
      return <IdleView layout={idle} />;
  }
}

function NowPlaying({ shape, media }: { shape: Shape; media: Media }) {
  const { time } = useClock();
  return (
    <div className="relative grid h-full grid-cols-[1fr_auto_1fr] items-center px-4">
      <Artwork media={media} className="size-6 rounded-full" badgeClass="size-2.5" />
      <span className="font-bold tabular-nums">{time}</span>
      <Equalizer playing={media.playing} className="justify-self-end" />
      <ProgressLine media={media} shape={shape} />
    </div>
  );
}

const NO_LINES: LyricLine[] = [];

function NowSinging({ shape, media, lyrics }: { shape: Shape; media: Media; lyrics: Lyrics }) {
  const { state, offset } = lyrics;
  const lines = state.status === 'ready' ? state.lines : NO_LINES;
  const index = useCurrentLine(lines, media, offset);
  const line = lines[index];
  return (
    <div className="relative flex h-full items-center gap-4 px-3.5">
      <Artwork media={media} className="size-7 rounded-lg" badgeClass="size-3" />
      <p className="line-clamp-2 min-w-0 flex-1 text-center text-sm leading-tight font-bold">
        {line ? (
          <LyricText
            key={index}
            line={line}
            next={lines[index + 1]}
            media={media}
            offset={offset}
          />
        ) : (
          media.title
        )}
      </p>
      <Equalizer playing={media.playing} />
      <ProgressLine media={media} shape={shape} />
    </div>
  );
}

/** Runs along the island's lower edge and a little way up its corners. */
function ProgressLine({ media, shape }: { media: Media; shape: Shape }) {
  const { share } = usePlayback(media);
  const path = lowerEdge(shape);
  return (
    <svg
      aria-hidden
      width={shape.width}
      height={shape.height}
      className="pointer-events-none absolute top-0 left-0 fill-none stroke-2"
      strokeLinecap="round"
    >
      <path d={path} className="stroke-white/12" />
      {share > 0 && (
        <path d={path} pathLength={1} strokeDasharray={`${share} 2`} className="stroke-(--tint)" />
      )}
    </svg>
  );
}

function Countdown({ timer }: { timer: FocusTimer }) {
  const now = useNow('second').getTime();
  const Icon = timer.phase === 'work' ? Timer : Coffee;
  return (
    <div className="flex h-full items-center justify-between px-4 font-bold tabular-nums">
      <Icon className="size-4 text-accent" />
      <span className={timer.endsAt === null ? 'text-white/50' : undefined}>
        {formatDuration(timeLeft(timer, now))}
      </span>
    </div>
  );
}
