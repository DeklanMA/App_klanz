import { Inbox, X } from 'lucide-react';
import { commands, run } from '@/ipc/commands';
import { updateSettings, useSettings } from '@/settings/store';
import { AppIcon } from '@/ui/AppIcon';
import { EmptyState, PanelButton } from './EmptyState';
import { fileName } from './files';

/** Files kept at hand: drop them here, drag them out where they are needed. */
export function ShelfPanel() {
  const files = useSettings((settings) => settings.shelf.files);
  const set = (next: string[]) => updateSettings({ shelf: { files: next } });
  if (files.length === 0) return <EmptyState icon={Inbox}>Drop files here to keep them</EmptyState>;

  return (
    <div className="flex h-full flex-col gap-2">
      <ul className="grid min-h-0 flex-1 auto-rows-min grid-cols-5 gap-1.5 overflow-y-auto pr-1">
        {files.map((path) => (
          <li key={path} className="group relative">
            <button
              type="button"
              draggable
              title={path}
              className="flex w-full flex-col items-center gap-1 rounded-xl p-1.5 hover:bg-white/10"
              onDragStart={(event) => {
                // Windows takes over, so that other programs receive the file.
                event.preventDefault();
                run(commands.dragFiles([path]));
              }}
              onDoubleClick={() => run(commands.openItem(path))}
            >
              <AppIcon id={path} className="size-8" />
              <span className="w-full truncate text-center text-[10px] text-white/75">
                {fileName(path)}
              </span>
            </button>
            <button
              type="button"
              aria-label={`Remove ${fileName(path)}`}
              className="absolute top-0 right-0 grid size-4.5 place-items-center rounded-full bg-[#3a3a3e] opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              onClick={() => set(files.filter((other) => other !== path))}
            >
              <X className="size-3" />
            </button>
          </li>
        ))}
      </ul>
      <footer className="flex items-center justify-between text-[11px] text-white/50">
        Drag out to use · double-click to open
        <PanelButton onClick={() => set([])}>Clear</PanelButton>
      </footer>
    </div>
  );
}
