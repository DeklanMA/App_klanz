import { on } from '@/ipc/events';

export const onWallpaper = (handler: (version: number | null) => void) =>
  on('wallpaper:changed', handler);
