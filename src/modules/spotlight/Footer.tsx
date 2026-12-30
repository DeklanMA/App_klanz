import { Lock, LogOut, type LucideIcon, Moon, Power, RotateCcw, Settings, X } from 'lucide-react';
import { useState } from 'react';
import { commands, run } from '@/ipc/commands';
import type { PowerAction } from '@/ipc/types';
import { cx } from '@/lib/cx';

/** `confirm` marks what closes every program and so needs a second click. */
const ACTIONS: { action: PowerAction; name: string; icon: LucideIcon; confirm?: boolean }[] = [
  { action: 'lock', name: 'Lock', icon: Lock },
  { action: 'sleep', name: 'Sleep', icon: Moon },
  { action: 'signOut', name: 'Sign out', icon: LogOut, confirm: true },
  { action: 'restart', name: 'Restart', icon: RotateCcw, confirm: true },
  { action: 'shutDown', name: 'Shut down', icon: Power, confirm: true },
];

const BUTTON =
  'flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors';

/** Settings and power, below the apps and results. */
export function Footer({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState<PowerAction | null>(null);
  const close = () => {
    setOpen(false);
    setAsking(null);
  };

  return (
    <footer
      className="flex h-12 shrink-0 items-center justify-between gap-1 border-t border-line px-3"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        if (open) close();
        else onDone();
      }}
    >
      <button
        type="button"
        className={cx(BUTTON, 'text-muted hover:bg-fill hover:text-ink')}
        onClick={() => {
          onDone();
          run(commands.runAction('klanz:settings'));
        }}
      >
        <Settings className="size-4" />
        {!open && 'Settings'}
      </button>
      {open ? (
        <div role="group" aria-label="Power" className="flex items-center gap-1">
          {ACTIONS.map(({ action, name, icon: Icon, confirm }) => (
            <button
              key={action}
              type="button"
              className={cx(
                BUTTON,
                asking === action ? 'bg-[#ff3b30] text-white' : 'hover:bg-fill',
              )}
              onClick={() => {
                if (confirm && asking !== action) {
                  setAsking(action);
                  return;
                }
                onDone();
                run(commands.runPower(action));
              }}
            >
              <Icon className="size-4" />
              {asking === action ? `${name}?` : name}
            </button>
          ))}
          <button
            type="button"
            aria-label="Close power options"
            className={cx(BUTTON, 'text-muted hover:bg-fill hover:text-ink')}
            onClick={close}
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          aria-label="Power options"
          className={cx(BUTTON, 'hover:bg-fill')}
          onClick={() => setOpen(true)}
        >
          <Power className="size-4" />
        </button>
      )}
    </footer>
  );
}
