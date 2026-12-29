import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { commands, run } from '@/ipc/commands';
import type { App, QuietApp } from '@/ipc/types';
import { updateSettings, useSettings } from '@/settings/store';
import { AppIcon } from '@/ui/AppIcon';
import { Switch } from '@/ui/Switch';
import { Group, inputClass, Row } from '../controls';

export function QuietPage() {
  const apps = useSettings((settings) => settings.quiet.apps);
  const set = (next: QuietApp[]) => updateSettings({ quiet: { apps: next } });
  const change = (id: string, patch: Partial<QuietApp>) =>
    set(apps.map((app) => (app.id === id ? { ...app, ...patch } : app)));

  return (
    <>
      <Group title="Add an app">
        <Row
          label="Hide Klanz for an app"
          hint="Good for editors, timelines and games that need the whole screen."
        >
          <AppChoice
            known={apps}
            onChoose={({ id, name }) => set([...apps, { id, name, dock: true, island: true }])}
          />
        </Row>
      </Group>
      <Group title={`Quiet apps (${apps.length})`}>
        {apps.map(({ id, name, dock, island }) => (
          <div key={id} className="flex items-center gap-3 px-4 py-2.5 text-xs">
            <AppIcon id={id} className="size-6" />
            <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
            <span className="text-muted">Dock</span>
            <Switch
              label={`Hide the dock for ${name}`}
              checked={dock}
              onChange={(on) => change(id, { dock: on })}
            />
            <span className="ml-2 text-muted">Island</span>
            <Switch
              label={`Hide the island for ${name}`}
              checked={island}
              onChange={(on) => change(id, { island: on })}
            />
            <button
              type="button"
              aria-label={`Remove ${name}`}
              className="ml-1 rounded-lg p-1.5 text-muted hover:bg-fill hover:text-ink"
              onClick={() => set(apps.filter((app) => app.id !== id))}
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        ))}
        {apps.length === 0 && (
          <p className="px-4 py-3 text-[11px] text-muted">
            A switch that is on hides that part while the app is in front.
          </p>
        )}
      </Group>
    </>
  );
}

/** Running apps first, as the wanted one is usually open. */
function AppChoice(props: { known: QuietApp[]; onChoose: (app: App) => void }) {
  const [installed, setInstalled] = useState<App[]>([]);
  const [running, setRunning] = useState<App[]>([]);
  useEffect(() => {
    run(commands.listApps().then(setInstalled));
    run(commands.getDesktop().then(({ apps }) => setRunning(apps)));
  }, []);

  const fresh = (apps: App[]) => apps.filter(({ id }) => !props.known.some((app) => app.id === id));
  const options = (apps: App[]) =>
    fresh(apps).map(({ id, name }) => (
      <option key={id} value={id}>
        {name}
      </option>
    ));
  return (
    <select
      aria-label="App"
      className={`${inputClass} w-56`}
      value=""
      onChange={(event) => {
        const app = [...running, ...installed].find(({ id }) => id === event.target.value);
        if (app) props.onChoose(app);
      }}
    >
      <option value="" disabled>
        Choose an app…
      </option>
      <optgroup label="Open now">{options(running)}</optgroup>
      <optgroup label="Installed">
        {options(installed.filter(({ id }) => !running.some((app) => app.id === id)))}
      </optgroup>
    </select>
  );
}
