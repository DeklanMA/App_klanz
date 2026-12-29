import {
  ArrowDownToLine,
  Bell,
  ClipboardList,
  HeartPulse,
  Inbox,
  MoonStar,
  Music,
  Repeat2,
  Timer,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { IslandTab, TabId } from '@/ipc/types';

export interface TabInfo {
  label: string;
  icon: LucideIcon;
  /** Gradient of the icon's tile in the settings. */
  tile: string;
}

export const TABS: Record<TabId, TabInfo> = {
  media: { label: 'Media', icon: Music, tile: 'from-[#ff375f] to-[#d30f45]' },
  shelf: { label: 'Shelf', icon: Inbox, tile: 'from-[#32ade6] to-[#0077b0]' },
  focus: { label: 'Focus', icon: Timer, tile: 'from-[#ff9f0a] to-[#d97b00]' },
  clipboard: { label: 'Clipboard', icon: ClipboardList, tile: 'from-[#a970ff] to-[#7038d0]' },
  notifications: { label: 'Notifications', icon: Bell, tile: 'from-[#ff6961] to-[#c9302c]' },
  downloads: { label: 'Downloads', icon: ArrowDownToLine, tile: 'from-[#0a84ff] to-[#0060df]' },
  actions: { label: 'Actions', icon: Zap, tile: 'from-[#5e5ce6] to-[#3f3dc4]' },
  prayer: { label: 'Prayer', icon: MoonStar, tile: 'from-[#34c790] to-[#14805a]' },
  convert: { label: 'Convert', icon: Repeat2, tile: 'from-[#bf5af2] to-[#8944ab]' },
  wellness: { label: 'Wellness', icon: HeartPulse, tile: 'from-[#30c0b8] to-[#1a6f9e]' },
};

/** Applies an order of the visible tabs; hidden ones keep their place. */
export function reorderVisible(tabs: IslandTab[], order: TabId[]): IslandTab[] {
  const queue = order.flatMap((id) => tabs.filter((tab) => tab.id === id));
  return tabs.map((tab) => (order.includes(tab.id) ? (queue.shift() ?? tab) : tab));
}

/** Moves a tab up (-1) or down (1), stopping at the ends. */
export function moveTab(tabs: IslandTab[], index: number, step: -1 | 1): IslandTab[] {
  const target = index + step;
  const [from, to] = [tabs[index], tabs[target]];
  if (!from || !to) return tabs;
  return tabs.map((tab, at) => (at === index ? to : at === target ? from : tab));
}
