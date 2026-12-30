/** Mirrors the serialised Rust types in `src-tauri/src`. */

export type Theme = 'system' | 'dark' | 'light';
export type DockPosition = 'bottom' | 'left' | 'right';
export type DockAlignment = 'start' | 'center' | 'end';
/** `autoHide` slides in when the pointer reaches the screen edge. */
export type TaskbarMode = 'hidden' | 'autoHide' | 'normal';
export type PowerAction = 'lock' | 'sleep' | 'signOut' | 'restart' | 'shutDown';
export type IconStyle = 'vivid' | 'light' | 'dark' | 'tinted' | 'glass' | 'plain';
export type IconShape = 'rounded' | 'circle' | 'square';
export type IslandStyle = 'notch' | 'island';
export type IslandDesign = 'classic' | 'horizon';
/** `smart` hides the island only while a window is in the way. */
export type IslandHiding = 'smart' | 'always' | 'never';
export type IdleItem =
  | 'none'
  | 'sky'
  | 'weather'
  | 'temperature'
  | 'clock'
  | 'date'
  | 'battery'
  | 'volume'
  | 'usage'
  | 'network'
  | 'camera'
  | 'mark';
export type IdleSlot = 'left' | 'center' | 'right';
export type IdleLayout = Record<IdleSlot, IdleItem>;
export type TabId =
  | 'media'
  | 'shelf'
  | 'focus'
  | 'clipboard'
  | 'notifications'
  | 'downloads'
  | 'actions'
  | 'prayer'
  | 'convert'
  | 'wellness';
export type PrayerMethod =
  'kemenag' | 'muslimWorldLeague' | 'ummAlQura' | 'egypt' | 'karachi' | 'northAmerica';
export type PictureFormat = 'png' | 'jpeg' | 'webp' | 'bmp';
export type TemperatureUnit = 'celsius' | 'fahrenheit';
export type WidgetKind =
  'clock' | 'calendar' | 'weather' | 'cpu' | 'memory' | 'network' | 'battery' | 'system';

export interface PinnedApp {
  id: string;
  name: string;
}

export interface QuickAction {
  id: string;
  label: string;
  icon: string;
  target: string;
}

export interface Widget {
  kind: WidgetKind;
  /** A design of its kind; unknown ones stand for the first. */
  style: string;
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Place {
  name: string;
  latitude: number;
  longitude: number;
}

export type Repeat = 'never' | 'weekly' | 'monthly' | 'yearly';

export interface AgendaEvent {
  id: string;
  /** `yyyy-mm-dd`, in local time; the first day if it repeats. */
  date: string;
  title: string;
  /** `hh:mm`, or `null` for the whole day. */
  time: string | null;
  repeat: Repeat;
}

/** A text that is often needed, found by its name in Spotlight. */
export interface Snippet {
  id: string;
  name: string;
  text: string;
}

export interface IslandTab {
  id: TabId;
  enabled: boolean;
}

export interface QuietApp {
  id: string;
  name: string;
  dock: boolean;
  island: boolean;
}

export interface FocusTimer {
  phase: 'work' | 'rest';
  /** `null` while paused. */
  endsAt: number | null;
  /** Milliseconds left when it was last started or paused. */
  remaining: number;
}

export interface CalendarFeed {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
}

export interface Settings {
  general: { launchAtStartup: boolean };
  appearance: {
    theme: Theme;
    accent: string;
    transparency: number;
    blur: number;
    animations: boolean;
    iconStyle: IconStyle;
    iconShape: IconShape;
    /** `null` keeps the folders of Windows. */
    folderColor: string | null;
    clock24h: boolean;
  };
  dock: {
    enabled: boolean;
    position: DockPosition;
    alignment: DockAlignment;
    iconSize: number;
    iconGap: number;
    /** Between the dock and the edge of the screen. */
    edgeGap: number;
    /** Of the bar alone, in percent; `null` follows the appearance. */
    transparency: number | null;
    magnification: number;
    autoHide: boolean;
    showRunning: boolean;
    showStatus: boolean;
    reserveSpace: boolean;
    taskbar: TaskbarMode;
    /** Parts of the control centre the user removed. */
    hiddenControls: string[];
    pinned: PinnedApp[];
  };
  island: {
    enabled: boolean;
    style: IslandStyle;
    design: IslandDesign;
    /** Percent. */
    scale: number;
    hiding: IslandHiding;
    browserTabs: boolean;
    reserveSpace: boolean;
    hideInFullscreen: boolean;
    hideDuration: number;
    expandDuration: number;
    showClock: boolean;
    /** Shows the volume keys' effect instead of the panel of Windows. */
    volumeKeys: boolean;
    idle: IdleLayout;
    /** Every tab in order, hidden ones included. */
    tabs: IslandTab[];
    showMedia: boolean;
    showNotifications: boolean;
    showDownloads: boolean;
    showStats: boolean;
    showLyrics: boolean;
    quickActions: QuickAction[];
  };
  spotlight: {
    shortcut: string;
    searchFiles: boolean;
    windowsKey: boolean;
    extraFolders: string[];
  };
  widgets: {
    enabled: boolean;
    locked: boolean;
    place: Place | null;
    unit: TemperatureUnit;
    items: Widget[];
  };
  agenda: { events: AgendaEvent[] };
  snippets: { items: Snippet[] };
  displays: {
    /** `null` follows the primary display. */
    target: string | null;
    dockEverywhere: boolean;
    islandEverywhere: boolean;
    /** Displays on which the dock and island always tuck themselves away. */
    autoHide: string[];
  };
  quiet: { apps: QuietApp[] };
  shelf: { files: string[] };
  clipboard: { enabled: boolean; save: boolean };
  focus: { workMinutes: number; restMinutes: number; timer: FocusTimer | null };
  calendar: {
    feeds: CalendarFeed[];
    hijri: boolean;
    upNext: boolean;
    /** Minutes before an event; 0 turns reminders off. */
    reminder: number;
  };
  prayer: { method: PrayerMethod; hanafi: boolean; reminders: boolean };
  /** Minutes between reminders; 0 turns one off. */
  wellness: { enabled: boolean; stand: number; water: number; eyes: number };
}

/** `null` resets a field; arrays are replaced as a whole. */
export type SettingsPatch = {
  [Section in keyof Settings]?: {
    [Key in keyof Settings[Section]]?: Settings[Section][Key] | null;
  };
};

export interface Display {
  id: string;
  name: string;
  width: number;
  height: number;
  primary: boolean;
}

export interface ClipboardItem {
  id: string;
  kind: 'text' | 'link' | 'image';
  text: string;
  pinned: boolean;
  at: number;
}

export interface App {
  id: string;
  name: string;
}

export interface RunningApp {
  id: string;
  name: string;
  /** Window handles, front to back. */
  windows: number[];
}

export interface Desktop {
  apps: RunningApp[];
}

export interface Metrics {
  cpu: number;
  memory: { used: number; total: number };
  network: { down: number; up: number };
  battery: { percent: number; charging: boolean } | null;
}

export interface SystemInfo {
  host: string;
  os: string;
  cpu: string;
  memory: number;
  diskUsed: number;
  diskTotal: number;
  uptimeSeconds: number;
}

export interface Media {
  app: string;
  title: string;
  artist: string;
  playing: boolean;
  positionMs: number;
  durationMs: number;
  updatedAtMs: number;
  artwork: number | null;
}

export interface Volume {
  level: number;
  muted: boolean;
}

export interface WindowDetails {
  handle: number;
  title: string;
  minimized: boolean;
}

export type MediaCommand = 'toggle' | 'next' | 'previous';

export interface Download {
  name: string | null;
  bytes: number;
  bytesPerSecond: number;
}

export interface Notification {
  id: number;
  app: string;
  /** Matches an app in the catalogue, when it is known. */
  appId: string;
  title: string;
  body: string;
  /** Unix time in milliseconds. */
  at: number;
}

export type ControlSwitch = 'wifi' | 'bluetooth' | 'doNotDisturb' | 'nightLight' | 'hotspot';

/** `null` marks something this computer does not have. */
export type Controls = Record<ControlSwitch, boolean | null> & {
  /** The network that provides internet access. */
  network: string | null;
};

export interface Brightness {
  level: number;
  display: string;
}

export interface AppVolume extends Volume {
  id: string;
  name: string;
}

export interface AudioOutput {
  id: string;
  name: string;
  device: string;
  active: boolean;
}

export interface Mixer {
  apps: AppVolume[];
  outputs: AudioOutput[];
}

export interface WifiNetwork {
  name: string;
  signal: number;
  secured: boolean;
  connected: boolean;
  saved: boolean;
}

export type Wifi =
  | { status: 'noAdapter' }
  | { status: 'locationDenied' }
  | { status: 'ready'; networks: WifiNetwork[] };

export interface Space {
  name: string;
  active: boolean;
}

export interface Program {
  id: string;
  name: string;
  processes: number;
  memory: number;
}

export interface TrayIcon {
  id: string;
  name: string;
}

export type TrayClick = 'left' | 'double' | 'right';

export interface SearchHit {
  kind: 'app' | 'file' | 'folder';
  id: string;
  name: string;
  detail: string;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
