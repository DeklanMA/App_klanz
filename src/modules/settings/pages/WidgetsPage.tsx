import { updateSettings, useSettings } from '@/settings/store';
import { Button, Group, Row, SegmentedRow, ToggleRow } from '../controls';
import { WidgetGallery } from './WidgetGallery';
import { PlaceInput } from '../controls/PlaceInput';

export function WidgetsPage() {
  const widgets = useSettings((settings) => settings.widgets);
  const set = (patch: Partial<typeof widgets>) => updateSettings({ widgets: patch });

  return (
    <>
      <Group>
        <ToggleRow
          label="Show widgets"
          checked={widgets.enabled}
          onChange={(enabled) => set({ enabled })}
        />
        <ToggleRow
          label="Lock positions"
          hint="When unlocked, drag widgets to move them and their corner to resize them."
          checked={widgets.locked}
          onChange={(locked) => set({ locked })}
        />
      </Group>
      <Group title="Weather">
        <Row label="City" hint="Weather comes from Open-Meteo, which only receives the location.">
          <PlaceInput value={widgets.place} onChange={(place) => set({ place })} />
        </Row>
        <SegmentedRow
          label="Temperature"
          value={widgets.unit}
          options={{ celsius: '°C', fahrenheit: '°F' }}
          onChange={(unit) => set({ unit })}
        />
      </Group>
      <h2 className="-mb-3 px-1 text-xs font-medium text-muted">
        Choose a design to show it on the desktop
      </h2>
      <WidgetGallery items={widgets.items} onChange={(items) => set({ items })} />
      <Group>
        <Row label="Default layout">
          <Button onClick={() => updateSettings({ widgets: { items: null } })}>Restore</Button>
        </Row>
      </Group>
    </>
  );
}
