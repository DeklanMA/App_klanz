import { getCurrentWindow } from '@tauri-apps/api/window';
import { useEffect } from 'react';

/** Publishes the window's screen position to CSS, for aligning glass. */
export function useWindowOrigin(): void {
  useEffect(() => {
    const window = getCurrentWindow();
    const publish = async () => {
      const [position, scale] = await Promise.all([window.outerPosition(), window.scaleFactor()]);
      const { style } = document.documentElement;
      style.setProperty('--window-x', String(position.x / scale));
      style.setProperty('--window-y', String(position.y / scale));
    };
    void publish();
    const stop = window.onMoved(() => void publish());
    return () => void stop.then((unlisten) => unlisten());
  }, []);
}
