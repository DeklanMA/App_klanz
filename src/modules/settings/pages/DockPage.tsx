import { Trash2 } from 'lucide-react';
import type { PinnedApp, TaskbarMode } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { AppIcon } from '@/ui/AppIcon';
import { IconTile } from '@/ui/IconTile';
import { WallpaperStage } from '../controls/WallpaperStage';
import { updateSettings, useSettings } from '@/settings/store';
import { ChoiceCard, Group, LinkRow, SegmentedRow, SliderRow, ToggleRow } from '../controls';

export function DockPage() {
  const dock = useSettings((settings) => settings.dock);
  const set = (patch: Partial<typeof dock>) => updateSettings({ dock: patch });
  const vertical = dock.position !== 'bottom';

  return (
    <>
      <DockPicture />
      <TaskbarChoice value={dock.taskbar} onChange={(taskbar) => set({ taskbar })} />
      <Group>
        <ToggleRow
          label="Enable dock"
          hint="Drop files or apps on the dock to pin them; right-click an icon to remove it."
          checked={dock.enabled}
          onChange={(enabled) => set({ enabled })}
        />
      </Group>
      <Group title="Position">
        <SegmentedRow
          label="Screen edge"
          value={dock.position}
          options={{ left: 'Left', bottom: 'Bottom', right: 'Right' }}
          onChange={(position) => set({ position })}
        />
        <SegmentedRow
          label="Alignment"
          value={dock.alignment}
          options={{
            start: vertical ? 'Top' : 'Left',
            center: 'Centre',
            end: vertical ? 'Bottom' : 'Right',
          }}
          onChange={(alignment) => set({ alignment })}
        />
        <SliderRow
          label="Distance from edge"
          min={0}
          max={64}
          step={1}
          format={(value) => `${value} px`}
          value={dock.edgeGap}
          onChange={(edgeGap) => set({ edgeGap })}
        />
      </Group>
      <Group title="Icons">
        <SliderRow
          label="Size"
          min={28}
          max={96}
          step={2}
          format={(value) => `${value} px`}
          value={dock.iconSize}
          onChange={(iconSize) => set({ iconSize })}
        />
        <SliderRow
          label="Icon spacing"
          min={0}
          max={32}
          step={1}
          format={(value) => `${value} px`}
          value={dock.iconGap}
          onChange={(iconGap) => set({ iconGap })}
        />
        <SliderRow
          label="Magnification"
          min={1}
          max={2}
          step={0.1}
          format={(value) => (value === 1 ? 'Off' : `${value.toFixed(1)}×`)}
          value={dock.magnification}
          onChange={(magnification) => set({ magnification })}
        />
      </Group>
      <Group>
        <LinkRow
          label="Transparency"
          hint="The dock can have its own, apart from everything else."
          page="appearance"
        />
      </Group>
      <Group title="Behaviour">
        <ToggleRow
          label="Hide automatically"
          hint="Move the pointer to the screen edge to bring the dock back."
          checked={dock.autoHide}
          onChange={(autoHide) => set({ autoHide })}
        />
        <ToggleRow
          label="Show running apps that are not pinned"
          checked={dock.showRunning}
          onChange={(showRunning) => set({ showRunning })}
        />
        <ToggleRow
          label="Show status area"
          hint="Network, sound, control center, calendar and more. Needs the bottom edge."
          checked={dock.showStatus}
          onChange={(showStatus) => set({ showStatus })}
        />
      </Group>
      <Group title="Screen space">
        <ToggleRow
          label="Reserve screen space for the dock"
          hint="Maximised windows end above the dock. Has no effect while it hides automatically."
          checked={dock.reserveSpace}
          onChange={(reserveSpace) => set({ reserveSpace })}
        />
        <LinkRow
          label="Displays"
          hint="Choose the display, or show the dock on all of them."
          page="displays"
        />
        <LinkRow
          label="Quiet mode"
          hint="Hide the dock while certain apps are in front."
          page="quiet"
        />
      </Group>
      <PinnedApps pinned={dock.pinned} onChange={(pinned) => set({ pinned })} />
    </>
  );
}

const TASKBAR: { mode: TaskbarMode; name: string; description: string }[] = [
  { mode: 'hidden', name: 'Hide Total', description: 'Clean desktop with only the dock visible.' },
  {
    mode: 'autoHide',
    name: 'Auto-Hide',
    description: 'Slides in when the pointer reaches the bottom edge.',
  },
  { mode: 'normal', name: 'Normal', description: 'The dock floats above the normal taskbar.' },
];

function TaskbarChoice(props: { value: TaskbarMode; onChange: (mode: TaskbarMode) => void }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-medium text-muted">
        How should the dock work with the Windows taskbar?
      </h2>
      <div role="radiogroup" aria-label="Windows taskbar" className="grid grid-cols-3 gap-2.5">
        {TASKBAR.map(({ mode, name, description }) => (
          <ChoiceCard
            key={mode}
            name={name}
            description={description}
            selected={mode === props.value}
            onSelect={() => props.onChange(mode)}
            picture={
              <>
                <span
                  className={cx(
                    'absolute left-1/2 h-2 w-20 -translate-x-1/2 rounded-full border border-white/40 bg-white/40',
                    mode === 'hidden' ? 'bottom-1.5' : 'bottom-4',
                  )}
                />
                {mode !== 'hidden' && (
                  <span
                    className={cx(
                      'absolute inset-x-1.5 rounded-xs bg-white/25',
                      mode === 'autoHide' ? 'bottom-0.5 h-0.5' : 'bottom-1 h-2',
                    )}
                  />
                )}
              </>
            }
          />
        ))}
      </div>
    </section>
  );
}

/** The dock as it would look, over the current wallpaper. */
function DockPicture() {
  const pinned = useSettings((settings) => settings.dock.pinned);
  return (
    <WallpaperStage>
      <div className="glass-frost flex gap-2 rounded-2xl p-2">
        {pinned.slice(0, 6).map(({ id }) => (
          <IconTile key={id} id={id} className="size-7" />
        ))}
      </div>
    </WallpaperStage>
  );
}

function PinnedApps(props: { pinned: PinnedApp[]; onChange: (pinned: PinnedApp[]) => void }) {
  return (
    <Group title={`Dock apps (${props.pinned.length})`}>
      {props.pinned.map(({ id, name }) => (
        <div key={id} className="flex items-center gap-3 px-4 py-2 text-xs">
          <AppIcon id={id} className="size-5" />
          <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
          <button
            type="button"
            aria-label={`Remove ${name}`}
            className="rounded-lg p-1.5 text-muted hover:bg-fill hover:text-ink"
            onClick={() => props.onChange(props.pinned.filter((app) => app.id !== id))}
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      ))}
      <p className="px-4 py-2.5 text-[11px] text-muted">
        Drop apps or files on the dock to add them, and drag its icons to reorder them.
      </p>
    </Group>
  );
}
