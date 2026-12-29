import type { Notification, PinnedApp, RunningApp } from '@/ipc/types';

export interface DockEntry extends PinnedApp {
  /** Window handles; empty when the app is not running. */
  windows: number[];
}

export function sameApp(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}

/** Splits the dock into pinned apps and the running ones not among them. */
export function buildEntries(
  pinned: PinnedApp[],
  running: RunningApp[],
  showRunning: boolean,
): { pinned: DockEntry[]; unpinned: DockEntry[] } {
  return {
    pinned: pinned.map((app) => ({
      ...app,
      windows: running.find(({ id }) => sameApp(id, app.id))?.windows ?? [],
    })),
    unpinned: showRunning
      ? running
          .filter(({ id }) => !pinned.some((app) => sameApp(app.id, id)))
          // Window order changes with every focus change; the dock must not.
          .toSorted((a, b) => a.name.localeCompare(b.name))
      : [],
  };
}

/** Notifications of the app that are still in the notification centre. */
export function countUnread(entry: DockEntry, notifications: Notification[]): number {
  return notifications.filter(({ appId }) => appId !== '' && sameApp(appId, entry.id)).length;
}

/** Pins dropped files under their name without extension, skipping known ones. */
export function pinPaths(pinned: PinnedApp[], paths: string[]): PinnedApp[] {
  const added = paths
    .filter((path) => !pinned.some(({ id }) => sameApp(id, path)))
    .map((path) => ({ id: path, name: displayName(path) }));
  return [...pinned, ...added];
}

function displayName(path: string): string {
  const name = path.split('\\').findLast(Boolean) ?? path;
  return name.replace(/(?<=.)\.[^.]+$/, '');
}
