import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import type {
  ClipboardItem,
  Desktop,
  Download,
  Media,
  Metrics,
  Notification,
  Settings,
  Volume,
} from './types';

interface Events {
  'settings:changed': Settings;
  'desktop:changed': Desktop;
  'media:changed': Media | null;
  'downloads:changed': Download[];
  'wallpaper:changed': number | null;
  'volume:changed': Volume | null;
  'volume:shown': Volume;
  'spotlight:shown': null;
  metrics: Metrics;
  'notifications:changed': Notification[];
  'panel:dismissed': null;
  'tucked:changed': string[];
  'clipboard:changed': ClipboardItem[];
}

/** Subscribes this window to a backend event and returns the unsubscriber. */
export function on<Name extends keyof Events>(
  name: Name,
  handler: (payload: Events[Name]) => void,
): () => void {
  const pending = getCurrentWebviewWindow().listen<Events[Name]>(name, (event) =>
    handler(event.payload),
  );
  return () => void pending.then((stop) => stop());
}
