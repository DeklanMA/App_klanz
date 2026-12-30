import { IconTheme } from './IconTheme';
import { WallpaperStage } from '../controls/WallpaperStage';
import { cx } from '@/lib/cx';
import { updateSettings, useSettings } from '@/settings/store';
import { Group, Row, SegmentedRow, SliderRow, ToggleRow } from '../controls';

export const ACCENTS: Record<string, string> = {
  '#0a84ff': 'Blue',
  '#bf5af2': 'Purple',
  '#ff375f': 'Pink',
  '#ff453a': 'Red',
  '#ff9f0a': 'Orange',
  '#ffd60a': 'Yellow',
  '#30d158': 'Green',
  '#8e8e93': 'Graphite',
};

const percent = (value: number) => `${value}%`;

export function AppearancePage() {
  const appearance = useSettings((settings) => settings.appearance);
  const dockTransparency = useSettings((settings) => settings.dock.transparency);
  const setDock = (transparency: number | null) => updateSettings({ dock: { transparency } });
  const set = (patch: Partial<typeof appearance>) => updateSettings({ appearance: patch });

  return (
    <>
      <WallpaperStage>
        <div className="glass-panel w-56 rounded-2xl p-3 text-white">
          <p className="mb-2 flex justify-between text-xs font-bold">
            Sound <span className="font-medium text-white/65">60%</span>
          </p>
          <div className="h-3 overflow-hidden rounded-full bg-black/35">
            <div className="h-full w-3/5 rounded-full bg-accent" />
          </div>
        </div>
      </WallpaperStage>
      <Group>
        <SegmentedRow
          label="Theme"
          value={appearance.theme}
          options={{ system: 'System', light: 'Light', dark: 'Dark' }}
          onChange={(theme) => set({ theme })}
        />
        <Row label="Accent colour">
          {Object.entries(ACCENTS).map(([color, name]) => (
            <button
              key={color}
              type="button"
              aria-label={name}
              aria-pressed={color === appearance.accent}
              className={cx(
                'size-5 rounded-full',
                color === appearance.accent && 'ring-2 ring-ink ring-offset-2 ring-offset-raised',
              )}
              style={{ background: color }}
              onClick={() => set({ accent: color })}
            />
          ))}
          <input
            type="color"
            aria-label="Custom accent colour"
            className="ml-1 h-6 w-8 bg-transparent"
            value={appearance.accent}
            onChange={(event) => set({ accent: event.target.value })}
          />
        </Row>
      </Group>
      <IconTheme />
      <Group title="Glass">
        <SliderRow
          label="Transparency"
          min={0}
          max={100}
          format={percent}
          value={appearance.transparency}
          onChange={(transparency) => set({ transparency })}
        />
        <ToggleRow
          label="Separate transparency for the dock"
          hint="Only the bar itself; its panels and the island keep the value above."
          checked={dockTransparency !== null}
          onChange={(own) => setDock(own ? appearance.transparency : null)}
        />
        {dockTransparency !== null && (
          <SliderRow
            label="Dock transparency"
            hint="At 100%, and without blur, only the icons remain."
            min={0}
            max={100}
            format={percent}
            value={dockTransparency}
            onChange={setDock}
          />
        )}
        <SliderRow
          label="Blur"
          hint="At 0% you see what is really behind; above, a frosted wallpaper."
          min={0}
          max={100}
          step={5}
          format={percent}
          value={appearance.blur}
          onChange={(blur) => set({ blur })}
        />
      </Group>
      <Group>
        <ToggleRow
          label="Animations"
          checked={appearance.animations}
          onChange={(animations) => set({ animations })}
        />
      </Group>
    </>
  );
}
