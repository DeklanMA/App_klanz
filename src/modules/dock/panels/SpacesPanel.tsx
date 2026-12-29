import { Monitor, X } from 'lucide-react';
import { useState } from 'react';
import { usePolled } from '@/hooks/usePolled';
import { commands, run } from '@/ipc/commands';
import { cx } from '@/lib/cx';
import { Pill, Title } from './parts';

const INTERVAL = 1500;

export function SpacesPanel({ close }: { close: () => void }) {
  const [spaces, refresh] = usePolled(commands.getSpaces, INTERVAL);
  const [busy, setBusy] = useState(false);
  const active = spaces?.findIndex((space) => space.active) ?? -1;

  // Windows animates between desktops; a second change meanwhile gets lost.
  const change = (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    run(
      action()
        .then(refresh)
        .finally(() => setBusy(false)),
    );
  };

  return (
    <div className="w-72 p-3">
      <Title
        side={
          <span className="flex items-center gap-1.5">
            <span className="mr-1 text-[11px] text-white/60 tabular-nums">
              {active + 1} / {spaces?.length ?? 1}
            </span>
            <Pill
              onClick={() => {
                close();
                run(commands.openTaskView());
              }}
            >
              Task View
            </Pill>
            <Pill accent onClick={() => change(commands.createSpace)}>
              + New
            </Pill>
          </span>
        }
      >
        Desktops
      </Title>
      <ul className="mt-2.5 flex max-h-72 flex-col gap-1.5 overflow-y-auto">
        {spaces?.map((space, index) => (
          <li
            key={index}
            className={cx(
              'glass-card relative flex items-center transition-colors',
              space.active ? 'bg-accent/35!' : 'hover:bg-white/14!',
            )}
          >
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2.5 p-2 text-left text-xs font-semibold"
              onClick={() => change(() => commands.switchSpace(index))}
            >
              <span
                className={cx(
                  'grid size-6 shrink-0 place-items-center rounded-lg text-[11px]',
                  space.active ? 'bg-accent' : 'bg-white/14',
                )}
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 truncate">{space.name}</span>
              {space.active && (
                <span className="rounded-full bg-accent/40 px-2 py-0.5 text-[10px] text-sky-200">
                  Active
                </span>
              )}
            </button>
            {spaces.length > 1 && (
              <button
                type="button"
                aria-label={`Close ${space.name}`}
                title="Close; its windows move to the next desktop"
                className="mr-1.5 grid size-6 place-items-center rounded-full text-white/60 hover:bg-white/20 hover:text-white"
                onClick={() => change(() => commands.closeSpace(index))}
              >
                <X className="size-3" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="mt-1.5 flex w-full items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition-colors hover:bg-white/10"
        onClick={() => {
          close();
          run(commands.runAction('klanz:desktop'));
        }}
      >
        <Monitor className="mx-1 size-4" />
        <span className="flex-1 text-left">Show Desktop</span>
        <kbd className="rounded-md bg-white/12 px-1.5 py-0.5 font-sans text-[10px]">Win + D</kbd>
      </button>
      <p className="mt-1.5 text-center text-[10px] text-white/50">
        Scroll on the button to switch · Right-click to show the desktop
      </p>
    </div>
  );
}
