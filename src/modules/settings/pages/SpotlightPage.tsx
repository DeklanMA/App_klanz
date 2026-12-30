import { useEffect, useState } from 'react';
import { commands, run } from '@/ipc/commands';
import { updateSettings, useSettings } from '@/settings/store';
import { ChoiceCard, Group, inputClass, Row, ToggleRow } from '../controls';
import { Snippets } from './Snippets';
import { ShortcutInput } from '../controls/ShortcutInput';

/** Long enough for a changed shortcut to be saved and registered. */
const CHECK_DELAY = 400;

const EXAMPLES = [
  { text: '125000 * 12', hint: 'Calculates; Enter copies the answer.' },
  { text: '5 kg to lb', hint: 'Converts length, weight, temperature, volume, speed and more.' },
  { text: '100 usd to idr', hint: 'Converts money. Daily rates by exchangerate-api.com.' },
  { text: 'meeting tomorrow at 9', hint: 'Adds an event. “Every Monday” makes it repeat.' },
  { text: 'clip, or clip invoice', hint: 'Finds what you copied, if clipboard history is on.' },
  { text: 'timer 25, mute, volume 40, next track', hint: 'Runs a command.' },
];

export function SpotlightPage() {
  const { shortcut, searchFiles, windowsKey, extraFolders } = useSettings(
    (settings) => settings.spotlight,
  );
  const error = useShortcutError(shortcut);

  return (
    <>
      <section>
        <h2 className="mb-2 px-1 text-xs font-medium text-muted">
          What should the Windows key open?
        </h2>
        <div role="radiogroup" aria-label="Windows key" className="grid grid-cols-2 gap-2.5">
          <ChoiceCard
            name="Klanz Launcher"
            description="All apps with instant search. Win + E and other combinations keep working."
            selected={windowsKey}
            onSelect={() => updateSettings({ spotlight: { windowsKey: true } })}
            picture={
              <span className="absolute inset-x-12 top-2.5 grid justify-items-center gap-2">
                <span className="h-2 w-full rounded-full bg-white/35" />
                <span className="flex gap-1.5">
                  {['#0a84ff', '#30d158', '#ff9f0a', '#bf5af2'].map((color) => (
                    <span key={color} className="size-3.5 rounded" style={{ background: color }} />
                  ))}
                </span>
              </span>
            }
          />
          <ChoiceCard
            name="Windows Start"
            description="The built-in Start menu, as usual. The dock's first icon still opens the launcher."
            selected={!windowsKey}
            onSelect={() => updateSettings({ spotlight: { windowsKey: false } })}
            picture={
              <span className="absolute bottom-0 left-1/2 grid h-11 w-20 -translate-x-1/2 content-start gap-1 rounded-t-md bg-[#1c2430] p-1.5">
                <span className="h-1 rounded-full bg-white/25" />
                <span className="grid grid-cols-4 gap-1">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((tile) => (
                    <span key={tile} className="h-2 rounded-xs bg-white/25" />
                  ))}
                </span>
              </span>
            }
          />
        </div>
      </section>
      <Group>
        <Row
          label="Shortcut"
          hint={
            error
              ? 'Another app already uses this shortcut. Choose a different one.'
              : 'Opens search from anywhere.'
          }
        >
          <ShortcutInput
            label="Spotlight shortcut"
            value={shortcut}
            onChange={(value) => updateSettings({ spotlight: { shortcut: value } })}
          />
        </Row>
      </Group>
      <Group title="Results">
        <ToggleRow
          label="Files and folders"
          hint="Searches Desktop, Documents, Downloads, Pictures, Videos and Music."
          checked={searchFiles}
          onChange={(value) => updateSettings({ spotlight: { searchFiles: value } })}
        />
        {searchFiles && (
          <div className="px-4 py-3">
            <label className="mb-2 block" htmlFor="extra-folders">
              Additional folders, one per line
            </label>
            <textarea
              id="extra-folders"
              rows={3}
              spellCheck={false}
              placeholder="C:\Projects"
              className={`${inputClass} w-full resize-none`}
              defaultValue={extraFolders.join('\n')}
              onBlur={(event) =>
                updateSettings({
                  spotlight: {
                    extraFolders: event.target.value
                      .split('\n')
                      .map((line) => line.trim())
                      .filter(Boolean),
                  },
                })
              }
            />
          </div>
        )}
      </Group>
      <Snippets />
      <Group title="Also try typing">
        {EXAMPLES.map(({ text, hint }) => (
          <Row key={text} label={text} hint={hint} />
        ))}
      </Group>
      <p className="px-1 text-xs text-muted">
        Enter opens the selected result. Ctrl + Enter shows a file in its folder.
      </p>
    </>
  );
}

function useShortcutError(shortcut: string): string | null {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(
      () => run(commands.shortcutError().then(setError)),
      CHECK_DELAY,
    );
    return () => window.clearTimeout(timer);
  }, [shortcut]);
  return error;
}
