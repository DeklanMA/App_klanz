import { useState } from 'react';
import type { Media } from '@/ipc/types';
import type { LyricLine } from '@/lib/lyrics';
import { playbackPosition } from './activity';

/** Lines before a long instrumental should not take half a minute to fill. */
const MAX_SWEEP = 8_000;

interface Props {
  line: LyricLine;
  next: LyricLine | undefined;
  media: Media;
  offset: number;
}

/**
 * A line that fills while it is sung. Only lines carry time stamps, so
 * progress within one is an even estimate. Give each line its own `key`.
 */
export function LyricText({ line, next, media, offset }: Props) {
  const [startedAt] = useState(() => Date.now());
  const elapsed = Math.max(0, playbackPosition(media, startedAt) + offset - line.at);
  const duration = Math.min((next?.at ?? line.at + MAX_SWEEP) - line.at, MAX_SWEEP);
  return (
    <span
      className="animate-[sweep_linear_both] bg-linear-to-r from-white from-50% to-white/35 to-50% bg-size-[200%_100%] bg-clip-text text-transparent"
      style={{
        animationDuration: `${duration}ms`,
        animationDelay: `-${elapsed}ms`,
        animationPlayState: media.playing ? 'running' : 'paused',
      }}
    >
      {line.text || '♪'}
    </span>
  );
}
