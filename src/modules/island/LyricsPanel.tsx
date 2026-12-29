import { MicVocal, X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import type { Media } from '@/ipc/types';
import { cx } from '@/lib/cx';
import type { LyricLine } from '@/lib/lyrics';
import { EmptyState } from './EmptyState';
import { LyricText } from './LyricText';
import { useCurrentLine, type Lyrics } from './useLyrics';

const NUDGE = 500;

const MESSAGES = {
  loading: 'Looking for lyrics…',
  missing: 'No synced lyrics for this track',
  failed: 'Lyrics are unavailable',
};

interface Props {
  media: Media;
  lyrics: Lyrics;
  onClose: () => void;
}

export function LyricsPanel({ media, lyrics, onClose }: Props) {
  const { state, offset, setOffset } = lyrics;
  return (
    <section className="flex h-full flex-col" aria-label="Lyrics">
      <header className="mb-2 flex items-center justify-between">
        <div className="flex items-center rounded-full border border-white/10 bg-white/5 text-[11px] font-semibold tabular-nums">
          <Nudge onClick={() => setOffset(offset - NUDGE)}>-0.5</Nudge>
          <button
            type="button"
            title="Reset"
            className="min-w-10 text-white/55"
            onClick={() => setOffset(0)}
          >
            {offset === 0 ? 'Sync' : `${offset > 0 ? '+' : ''}${offset / 1000}s`}
          </button>
          <Nudge onClick={() => setOffset(offset + NUDGE)}>+0.5</Nudge>
        </div>
        <button
          type="button"
          aria-label="Turn lyrics off"
          title="Turn lyrics off"
          className="grid size-7 place-items-center rounded-lg border border-white/10 bg-white/5 hover:bg-white/15"
          onClick={onClose}
        >
          <X className="size-3.5" />
        </button>
      </header>
      {state.status === 'ready' ? (
        <Lines lines={state.lines} media={media} offset={offset} />
      ) : (
        <EmptyState icon={MicVocal}>{MESSAGES[state.status]}</EmptyState>
      )}
    </section>
  );
}

function Nudge({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="rounded-full px-3 py-1 hover:bg-white/10" onClick={onClick}>
      {children}
    </button>
  );
}

function Lines({ lines, media, offset }: { lines: LyricLine[]; media: Media; offset: number }) {
  const current = useCurrentLine(lines, media, offset);
  const active = useRef<HTMLLIElement>(null);

  useEffect(() => {
    active.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [current]);

  return (
    <ol className="min-h-0 flex-1 space-y-2.5 overflow-hidden mask-y-from-75% py-14 font-semibold">
      {lines.map((line, index) => (
        <li
          key={index}
          ref={index === current ? active : undefined}
          className={cx(
            'transition-colors duration-300',
            index === current ? 'text-[15px]' : index < current ? 'text-white/25' : 'text-white/55',
          )}
        >
          {index === current ? (
            <LyricText line={line} next={lines[index + 1]} media={media} offset={offset} />
          ) : (
            line.text || '♪'
          )}
        </li>
      ))}
    </ol>
  );
}
