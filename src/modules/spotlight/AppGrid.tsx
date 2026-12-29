import type { App } from '@/ipc/types';
import { IconTile } from '@/ui/IconTile';

/** Every installed app, shown until the user starts typing. */
export function AppGrid({ apps, onOpen }: { apps: App[]; onOpen: (app: App) => void }) {
  return (
    <ul className="grid min-h-0 grid-cols-6 gap-1 overflow-y-auto border-t border-line p-3">
      {apps.map((app) => (
        <li key={app.id}>
          <button
            type="button"
            title={app.name}
            className="flex w-full flex-col items-center gap-2 rounded-2xl px-1 py-3 transition-colors hover:bg-fill"
            onClick={() => onOpen(app)}
          >
            <IconTile id={app.id} className="size-11" />
            <span className="w-full truncate text-center text-[11px]">{app.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
