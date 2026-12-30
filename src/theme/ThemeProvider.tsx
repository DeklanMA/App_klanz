import { MotionConfig } from 'framer-motion';
import { useLayoutEffect, type ReactNode } from 'react';
import { useFeed } from '@/hooks/useFeed';
import { assets } from '@/ipc/assets';
import { commands } from '@/ipc/commands';
import { useSettings } from '@/settings/store';
import { readableOn } from './color';
import { useIsDark } from './useIsDark';
import { onWallpaper } from './wallpaper';

/** Turns appearance settings into the CSS variables everything is styled with. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { accent, transparency, blur, animations } = useSettings((s) => s.appearance);
  const dockTransparency = useSettings((s) => s.dock.transparency);
  const isDark = useIsDark();
  const wallpaper = useFeed(commands.getWallpaper, onWallpaper, null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = isDark ? 'dark' : 'light';
    root.dataset.animations = animations ? 'on' : 'off';
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--on-accent', readableOn(accent));
    // Fully clear glass would be unreadable, so some tint always remains.
    // Dark text needs more of it, as most wallpapers are darker than light glass.
    const clearest = isDark ? 0.85 : 0.5;
    root.style.setProperty('--glass-tint', `${100 - transparency * clearest}%`);
  }, [isDark, animations, accent, transparency]);

  useLayoutEffect(() => {
    const { style } = document.documentElement;
    if (dockTransparency === null) {
      style.removeProperty('--dock-tint');
      style.removeProperty('--dock-sheen');
      return;
    }
    // Icons stay readable without a bar, so this one may vanish completely.
    // Its shine and outline fade over the last quarter.
    const tint = 100 - dockTransparency;
    style.setProperty('--dock-tint', `${tint}%`);
    style.setProperty('--dock-sheen', `${Math.min(1, tint / 25)}`);
  }, [dockTransparency]);

  useLayoutEffect(() => {
    const { style } = document.documentElement;
    if (wallpaper === null || blur === 0) {
      style.setProperty('--wallpaper', 'none');
      return;
    }
    const url = assets.wallpaper(wallpaper, blur, screen.height / screen.width);
    style.setProperty('--wallpaper', `url("${url}")`);
    style.setProperty('--wallpaper-size', `${screen.width}px ${screen.height}px`);
  }, [wallpaper, blur]);

  return (
    <MotionConfig
      reducedMotion={animations ? 'user' : 'always'}
      {...(!animations && { transition: { duration: 0 } })}
    >
      {children}
    </MotionConfig>
  );
}
