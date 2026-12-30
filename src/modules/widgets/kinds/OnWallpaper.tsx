import type { ReactNode } from 'react';
import { useWallpaperTone } from '@/hooks/useWallpaperTone';
import { cx } from '@/lib/cx';

/** Text without a panel, so its colour follows what is behind it. */
export function OnWallpaper({ children, className }: { children: ReactNode; className?: string }) {
  const [ref, tone] = useWallpaperTone();
  return (
    <div
      ref={ref}
      className={cx(
        'flex h-full flex-col justify-center font-display',
        tone === 'light' ? 'text-[#2f3a45]' : 'text-white text-shadow-lg',
        className,
      )}
    >
      {children}
    </div>
  );
}
