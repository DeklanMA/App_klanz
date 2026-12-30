const BASE = 'http://klanz.localhost';

export const assets = {
  icon: (id: string) => `${BASE}/icon?id=${encodeURIComponent(id)}`,
  /** The icon as a full tile in its own colours. */
  badge: (id: string) => `${BASE}/badge?id=${encodeURIComponent(id)}`,
  trayIcon: (id: string) => `${BASE}/tray?id=${encodeURIComponent(id)}`,
  clip: (id: string) => `${BASE}/clip?id=${encodeURIComponent(id)}`,
  artwork: (version: number) => `${BASE}/artwork?v=${version}`,
  /** `version` only busts the browser cache when the wallpaper changes. */
  wallpaper: (version: number, blur: number, aspect: number) =>
    `${BASE}/wallpaper?blur=${blur}&aspect=${aspect.toFixed(4)}&v=${version}`,
};
