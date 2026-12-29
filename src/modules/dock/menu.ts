import { Menu, type MenuItemOptions, type PredefinedMenuItemOptions } from '@tauri-apps/api/menu';
import { commands, run } from '@/ipc/commands';
import type { DockPosition, PinnedApp } from '@/ipc/types';
import { updateSettings } from '@/settings/store';
import { sameApp, type DockEntry } from './items';

type Item = MenuItemOptions | PredefinedMenuItemOptions;

const separator: PredefinedMenuItemOptions = { item: 'Separator' };

/** Native menus can extend beyond the dock's window, which HTML cannot. */
async function popup(items: Item[]): Promise<void> {
  const menu = await Menu.new({ items });
  await menu.popup();
}

export function openEntryMenu(entry: DockEntry, pinned: PinnedApp[]): void {
  const isPinned = pinned.some(({ id }) => sameApp(id, entry.id));
  const isRunning = entry.windows.length > 0;
  const items: Item[] = [
    { text: entry.name, enabled: false },
    separator,
    {
      text: isRunning ? 'Open New Window' : 'Open',
      action: () => run(commands.openItem(entry.id)),
    },
    isPinned
      ? {
          text: 'Remove from Dock',
          action: () =>
            updateSettings({ dock: { pinned: pinned.filter(({ id }) => id !== entry.id) } }),
        }
      : {
          text: 'Keep in Dock',
          action: () =>
            updateSettings({
              dock: { pinned: [...pinned, { id: entry.id, name: entry.name }] },
            }),
        },
  ];
  if (isRunning) {
    items.push(separator, {
      text: entry.windows.length > 1 ? 'Close All Windows' : 'Close Window',
      action: () => run(commands.closeWindows(entry.windows)),
    });
  }
  run(popup(items));
}

export function openDockMenu(autoHide: boolean): void {
  const move = (position: DockPosition, text: string): Item => ({
    text,
    action: () => updateSettings({ dock: { position } }),
  });
  run(
    popup([
      {
        text: autoHide ? 'Turn Hiding Off' : 'Turn Hiding On',
        action: () => updateSettings({ dock: { autoHide: !autoHide } }),
      },
      separator,
      move('left', 'Position on Left'),
      move('bottom', 'Position on Bottom'),
      move('right', 'Position on Right'),
      separator,
      { text: 'Dock Settings…', action: () => run(commands.openSettings()) },
    ]),
  );
}
