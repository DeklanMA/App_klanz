import {
  Activity,
  AppWindow,
  Calculator,
  Camera,
  Folder,
  Globe,
  Lock,
  Mail,
  Music,
  Search,
  Settings,
  Scissors,
  Star,
  Terminal,
  type LucideIcon,
} from 'lucide-react';
import { createElement } from 'react';

/** Icons a quick action can use, by the name stored in settings. */
export const actionIcons: Record<string, LucideIcon> = {
  search: Search,
  scissors: Scissors,
  activity: Activity,
  lock: Lock,
  settings: Settings,
  folder: Folder,
  globe: Globe,
  terminal: Terminal,
  mail: Mail,
  music: Music,
  camera: Camera,
  calculator: Calculator,
  star: Star,
  app: AppWindow,
};

export function ActionIcon({ name, className }: { name: string; className?: string }) {
  return createElement(actionIcons[name] ?? AppWindow, { className });
}
