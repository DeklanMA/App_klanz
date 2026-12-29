import { Volume1, Volume2, VolumeX } from 'lucide-react';
import type { Volume } from '@/ipc/types';
import { cx } from '@/lib/cx';

export function VolumeBar({ volume, className }: { volume: Volume; className: string }) {
  const { level, muted } = volume;
  const silent = muted || level === 0;
  const Icon = silent ? VolumeX : level < 50 ? Volume1 : Volume2;
  return (
    <div
      role="status"
      aria-label={muted ? 'Muted' : `Volume ${level}%`}
      className={cx('flex items-center gap-3 text-xs font-bold tabular-nums', className)}
    >
      <Icon className={cx('size-4.5 shrink-0', silent && 'text-red-400')} />
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/18">
        <span
          className={cx(
            'block h-full rounded-full transition-[width] duration-100',
            muted ? 'bg-white/35' : 'bg-white',
          )}
          style={{ width: `${level}%` }}
        />
      </span>
      <span className="w-7 text-right">{level}</span>
    </div>
  );
}
