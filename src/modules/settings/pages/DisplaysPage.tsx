import { Monitor } from 'lucide-react';
import { useEffect, useState } from 'react';
import { commands, run } from '@/ipc/commands';
import type { Display } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { updateSettings, useSettings } from '@/settings/store';
import { Group, ToggleRow } from '../controls';

export function DisplaysPage() {
  const displays = useDisplays();
  const settings = useSettings((all) => all.displays);
  const set = (patch: Partial<typeof settings>) => updateSettings({ displays: patch });
  const target =
    displays.find(({ id }) => id === settings.target) ?? displays.find(({ primary }) => primary);

  return (
    <>
      <section>
        <h2 className="mb-2 px-1 text-xs font-medium text-muted">Main display</h2>
        <div role="radiogroup" aria-label="Main display" className="grid grid-cols-3 gap-2.5">
          {displays.map((display) => (
            <button
              key={display.id}
              type="button"
              role="radio"
              aria-checked={display === target}
              className={cx(
                'flex flex-col items-center gap-1 rounded-xl border p-4 transition-colors',
                display === target
                  ? 'border-accent bg-accent/15 ring-1 ring-accent'
                  : 'border-line bg-raised hover:bg-fill',
              )}
              // The primary display is followed when Windows changes it.
              onClick={() => set({ target: display.primary ? null : display.id })}
            >
              <Monitor className="size-8 text-accent" strokeWidth={1.5} />
              <span className="text-xs font-semibold">{display.name}</span>
              <span className="text-[11px] text-muted tabular-nums">
                {display.width} × {display.height}
                {display.primary && ' · Primary'}
              </span>
            </button>
          ))}
        </div>
      </section>
      <Group title="More displays">
        <ToggleRow
          label="Dock on all displays"
          hint="Each display gets a dock of its own, which needs some memory."
          checked={settings.dockEverywhere}
          onChange={(dockEverywhere) => set({ dockEverywhere })}
        />
        <ToggleRow
          label="Dynamic Island on all displays"
          checked={settings.islandEverywhere}
          onChange={(islandEverywhere) => set({ islandEverywhere })}
        />
      </Group>
      <Group title="Hide automatically on">
        {displays.map(({ id, name }) => (
          <ToggleRow
            key={id}
            label={name}
            hint="The dock and island stay away until the pointer reaches their edge."
            checked={settings.autoHide.includes(id)}
            onChange={(on) =>
              set({
                autoHide: on
                  ? [...settings.autoHide, id]
                  : settings.autoHide.filter((other) => other !== id),
              })
            }
          />
        ))}
      </Group>
    </>
  );
}

function useDisplays(): Display[] {
  const [displays, setDisplays] = useState<Display[]>([]);
  useEffect(() => {
    const refresh = () => run(commands.getDisplays().then(setDisplays));
    refresh();
    // Displays are usually plugged in while another window is in front.
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
  return displays;
}
