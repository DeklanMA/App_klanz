import { FastForward, Music, Pause, Play, Quote, Rewind } from 'lucide-react';
import { commands, run } from '@/ipc/commands';
import type { Media } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { formatDuration } from '@/lib/format';
import { VolumeButton } from '@/ui/VolumeButton';
import { Artwork } from './Artwork';
import { EmptyState } from './EmptyState';
import { Equalizer } from './Equalizer';
import { usePlayback } from './usePlayback';

const SIDE_BUTTON =
  'grid size-10 shrink-0 place-items-center rounded-xl border border-white/10 transition-colors';

interface Props {
  media: Media | null;
  showsLyrics: boolean;
  onToggleLyrics: () => void;
}

export function MediaPlayer({ media, showsLyrics, onToggleLyrics }: Props) {
  if (!media) return <EmptyState icon={Music}>Nothing is playing</EmptyState>;
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center gap-4">
        <Artwork media={media} className="size-16 rounded-2xl" badgeClass="size-5" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-bold">{media.title}</p>
          <p className="truncate text-sm font-medium text-white/60">{media.artist}</p>
        </div>
        <button
          type="button"
          aria-label="Lyrics"
          aria-pressed={showsLyrics}
          title="Lyrics"
          className={cx(
            SIDE_BUTTON,
            showsLyrics ? 'bg-white text-black' : 'bg-white/8 hover:bg-white/15',
          )}
          onClick={onToggleLyrics}
        >
          <Quote className="size-4 fill-current" />
        </button>
      </div>
      <Progress media={media} />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center">
        <Equalizer playing={media.playing} />
        <div className="flex items-center gap-6">
          <button
            type="button"
            aria-label="Previous"
            className="rounded-full p-2 hover:bg-white/10"
            onClick={() => run(commands.controlMedia('previous'))}
          >
            <Rewind className="size-5 fill-current" />
          </button>
          <button
            type="button"
            aria-label={media.playing ? 'Pause' : 'Play'}
            className="grid size-11 place-items-center rounded-full bg-white text-black transition-transform hover:scale-105 active:scale-95"
            onClick={() => run(commands.controlMedia('toggle'))}
          >
            {media.playing ? (
              <Pause className="size-5 fill-current" strokeWidth={0} />
            ) : (
              <Play className="size-5 translate-x-px fill-current" strokeWidth={0} />
            )}
          </button>
          <button
            type="button"
            aria-label="Next"
            className="rounded-full p-2 hover:bg-white/10"
            onClick={() => run(commands.controlMedia('next'))}
          >
            <FastForward className="size-5 fill-current" />
          </button>
        </div>
        <VolumeButton
          className={cx(SIDE_BUTTON, 'justify-self-end bg-white/8 hover:bg-white/15')}
          iconClass="size-4"
        />
      </div>
    </div>
  );
}

function Progress({ media }: { media: Media }) {
  const { position, share } = usePlayback(media);
  if (media.durationMs <= 0) return null;
  return (
    <div className="flex items-center gap-4 text-xs font-semibold text-white/55 tabular-nums">
      <span className="w-9">{formatDuration(position)}</span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/12">
        <span
          className="block h-full rounded-full bg-(--tint)"
          style={{ width: `${share * 100}%` }}
        />
      </span>
      <span className="w-9 text-right">-{formatDuration(media.durationMs - position)}</span>
    </div>
  );
}
