import { Settings } from 'lucide-react';
import { usePolled } from '@/hooks/usePolled';
import { assets } from '@/ipc/assets';
import { commands, run } from '@/ipc/commands';

const INTERVAL = 5000;

export function TrayPanel({ close }: { close: () => void }) {
  const [icons] = usePolled(commands.getTrayIcons, INTERVAL);

  return (
    <div className="w-36 p-2.5">
      <div className="grid min-h-16 grid-cols-4 content-start gap-1">
        {icons?.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-label={name}
            title={name}
            className="grid aspect-square place-items-center rounded-lg transition-colors hover:bg-white/15"
            onClick={() => run(commands.clickTrayIcon(id, 'left'))}
            onDoubleClick={() => run(commands.clickTrayIcon(id, 'double'))}
            onContextMenu={(event) => {
              event.preventDefault();
              event.stopPropagation();
              run(commands.clickTrayIcon(id, 'right'));
            }}
          >
            <img src={assets.trayIcon(id)} alt="" className="size-4.5 object-contain" />
          </button>
        ))}
        {icons?.length === 0 && (
          <p className="col-span-4 self-center py-3 text-center text-[11px] text-white/55">
            No icons
          </p>
        )}
      </div>
      <footer className="mt-1.5 flex items-center justify-between border-t border-white/12 pt-1.5 pl-1 text-[11px] font-semibold">
        Hidden Icons
        <button
          type="button"
          aria-label="Taskbar settings"
          title="Taskbar settings"
          className="grid size-6 place-items-center rounded-lg hover:bg-white/15"
          onClick={() => {
            run(commands.runAction('ms-settings:taskbar'));
            close();
          }}
        >
          <Settings className="size-3.5" />
        </button>
      </footer>
    </div>
  );
}
