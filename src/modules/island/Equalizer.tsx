import { cx } from '@/lib/cx';

/** Decorative: Windows does not share the sound itself. */
export function Equalizer({ playing, className }: { playing: boolean; className?: string }) {
  return (
    <span className={cx('flex h-3.5 items-center gap-0.75', className)} aria-hidden>
      {[0, 0.6, 0.25, 0.8, 0.45].map((delay) => (
        <span
          key={delay}
          className="h-full w-0.5 animate-[equalize_0.9s_ease-in-out_infinite_alternate] rounded-full bg-(--tint)"
          style={{
            animationDelay: `-${delay}s`,
            animationPlayState: playing ? 'running' : 'paused',
          }}
        />
      ))}
    </span>
  );
}
