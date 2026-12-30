import { invoke } from '@tauri-apps/api/core';
import type {
  App,
  Brightness,
  ClipboardItem,
  Controls,
  ControlSwitch,
  Desktop,
  Display,
  Download,
  Media,
  MediaCommand,
  Mixer,
  Notification,
  PictureFormat,
  Program,
  Rect,
  SearchHit,
  Settings,
  SettingsPatch,
  Space,
  SystemInfo,
  TrayClick,
  TrayIcon,
  Volume,
  Wifi,
  WindowDetails,
  PowerAction,
} from './types';

/** The only place that knows command names. */
export const commands = {
  getSettings: () => invoke<Settings>('settings_get'),
  updateSettings: (patch: SettingsPatch) => invoke<Settings>('settings_update', { patch }),
  exportSettings: () => invoke('settings_export'),
  shortcutError: () => invoke<string | null>('shortcut_error'),

  listApps: () => invoke<App[]>('apps_list'),
  openItem: (id: string) => invoke('item_open', { id }),
  revealItem: (path: string) => invoke('item_reveal', { path }),
  runAction: (target: string) => invoke('action_run', { target }),
  runPower: (action: PowerAction) => invoke('power_run', { action }),

  getDesktop: () => invoke<Desktop>('desktop_get'),
  activateWindows: (handles: number[]) => invoke('windows_activate', { handles }),
  closeWindows: (handles: number[]) => invoke('windows_close', { handles }),
  describeWindows: (handles: number[]) => invoke<WindowDetails[]>('windows_describe', { handles }),
  /** Draws live windows over this one; an empty list removes them. */
  showPreviews: (items: (Rect & { handle: number })[]) => invoke('previews_show', { items }),

  subscribeMetrics: (active: boolean) => invoke('metrics_subscribe', { active }),
  getVolume: () => invoke<Volume | null>('volume_get'),
  setVolume: (change: Partial<Volume>) => invoke('volume_set', { ...change }),
  /** Unlike `setVolume`, this makes the island show the result. */
  nudgeVolume: (step: number) => invoke('volume_nudge', { step }),
  getPrograms: () => invoke<Program[]>('programs_get'),
  systemInfo: () => invoke<SystemInfo>('system_info'),

  getControls: () => invoke<Controls>('controls_get'),
  setControl: (name: ControlSwitch, on: boolean) =>
    invoke<Controls>('controls_set', { switch: name, on }),
  getBrightness: () => invoke<Brightness | null>('brightness_get'),
  setBrightness: (level: number) => invoke('brightness_set', { level }),
  getMixer: () => invoke<Mixer>('mixer_get'),
  setAppVolume: (id: string, change: Partial<Volume>) => invoke('mixer_set', { id, ...change }),
  selectOutput: (id: string) => invoke('output_select', { id }),
  getWifi: (scan: boolean) => invoke<Wifi>('wifi_get', { scan }),
  connectWifi: (name: string, password?: string) => invoke('wifi_connect', { name, password }),
  disconnectWifi: () => invoke('wifi_disconnect'),

  getSpaces: () => invoke<Space[]>('spaces_get'),
  switchSpace: (index: number) => invoke('space_switch', { index }),
  createSpace: () => invoke('space_create'),
  closeSpace: (index: number) => invoke('space_close', { index }),
  openTaskView: () => invoke('task_view'),
  getTrayIcons: () => invoke<TrayIcon[]>('tray_get'),
  clickTrayIcon: (id: string, click: TrayClick) => invoke('tray_click', { id, click }),

  getMedia: () => invoke<Media | null>('media_get'),
  controlMedia: (command: MediaCommand) => invoke('media_control', { command }),
  getDownloads: () => invoke<Download[]>('downloads_get'),
  getNotifications: () => invoke<Notification[]>('notifications_get'),
  dismissNotification: (id: number) => invoke('notification_dismiss', { id }),
  clearNotifications: () => invoke('notifications_clear'),
  notificationsAllowed: () => invoke<boolean>('notifications_allowed'),
  testNotification: () => invoke('notification_test'),

  getClipboard: () => invoke<ClipboardItem[]>('clipboard_get'),
  copyClip: (id: string) => invoke('clipboard_copy', { id }),
  pinClip: (id: string, pinned: boolean) => invoke('clipboard_pin', { id, pinned }),
  removeClip: (id: string) => invoke('clipboard_remove', { id }),
  clearClipboard: () => invoke('clipboard_clear'),
  /** Call while the mouse button is down. */
  dragFiles: (paths: string[]) => invoke('files_drag', { paths }),
  /** Returns the paths of the new files. */
  convertImages: (paths: string[], format: PictureFormat) =>
    invoke<string[]>('images_convert', { paths, format }),
  fetchCalendar: (url: string, refresh = false) =>
    invoke<string>('calendar_fetch', { url, refresh }),

  search: (query: string) => invoke<SearchHit[]>('search', { query }),
  hideSpotlight: () => invoke('spotlight_hide'),
  openSettings: () => invoke('settings_open'),
  setHitRegion: (rects: Rect[] | null) => invoke('overlay_set_region', { rects }),
  /** While active, `panel:dismissed` reports clicks elsewhere and Escape. */
  watchPanel: (active: boolean) => invoke('panel_watch', { active }),
  /** Where the pointer is on this window, or `null` if it is elsewhere. */
  getPointer: () => invoke<[x: number, y: number] | null>('overlay_pointer'),
  setFocusable: (focusable: boolean) => invoke('overlay_set_focusable', { focusable }),
  getDisplays: () => invoke<Display[]>('displays_get'),
  /** Labels of the windows that should be out of sight. */
  getTucked: () => invoke<string[]>('tucked_get'),
  getWallpaper: () => invoke<number | null>('wallpaper_get'),
};

/** For fire-and-forget calls where the UI has nothing better to do than log. */
export function run(promise: Promise<unknown>): void {
  promise.catch((error: unknown) => console.error(error));
}
