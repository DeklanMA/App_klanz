import type { ReactNode } from 'react';
import { useFeed } from '@/hooks/useFeed';
import { assets } from '@/ipc/assets';
import { commands } from '@/ipc/commands';
import { onWallpaper } from '@/theme/wallpaper';

interface Props {
  children: ReactNode;
  align?: 'start' | 'center';
}

/** Shows a preview in front of the user's wallpaper. */
export function WallpaperStage({ children, align = 'center' }: Props) {
  const wallpaper = useFeed(commands.getWallpaper, onWallpaper, null);
  const url =
    wallpaper === null ? null : assets.wallpaper(wallpaper, 0, screen.height / screen.width);
  return (
    <div
      className={`flex h-28 shrink-0 justify-center overflow-hidden rounded-xl border border-line bg-[#25405c] bg-cover bg-center ${
        align === 'center' ? 'items-center' : 'items-start'
      }`}
      style={url ? { backgroundImage: `url("${url}")` } : undefined}
    >
      {children}
    </div>
  );
}
