import { useClock } from '@/hooks/useClock';
import { useWallpaperTone } from '@/hooks/useWallpaperTone';
import { cx } from '@/lib/cx';

/** Sits directly on the wallpaper, so its colour follows what is behind it. */
export function ClockWidget() {
  const { now, time, period } = useClock();
  const [ref, tone] = useWallpaperTone();
  return (
    <div
      ref={ref}
      className={cx(
        'flex h-full flex-col items-center justify-center text-center font-display font-semibold whitespace-nowrap',
        tone === 'light' ? 'text-[#2f3a45]' : 'text-white text-shadow-lg',
      )}
    >
      <span className="text-[max(11px,min(4.6cqw,11cqh))] tracking-[0.18em] uppercase">
        {now.toLocaleDateString([], { weekday: 'long' })}
      </span>
      <time className="text-[min(30cqw,66cqh)] leading-[1.05] font-bold tabular-nums">
        {time}
        {period && <span className="ml-[0.15em] text-[0.3em]">{period}</span>}
      </time>
      <span className="text-[max(12px,min(4.6cqw,11cqh))] tracking-wide">
        {now.toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}
      </span>
    </div>
  );
}
