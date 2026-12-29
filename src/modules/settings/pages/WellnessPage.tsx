import { intervalLabel, NUDGES, NUDGE_KINDS } from '@/modules/island/wellness';
import { updateSettings, useSettings } from '@/settings/store';
import { Group, SegmentedRow, ToggleRow } from '../controls';

export function WellnessPage() {
  const wellness = useSettings((settings) => settings.wellness);
  const set = (patch: Partial<typeof wellness>) => updateSettings({ wellness: patch });
  return (
    <>
      <Group>
        <ToggleRow
          label="Break reminders"
          hint="Short messages in the island, so it has to be enabled."
          checked={wellness.enabled}
          onChange={(enabled) => set({ enabled })}
        />
      </Group>
      <Group title="How often">
        {NUDGE_KINDS.map((kind) => {
          const { label, body, choices } = NUDGES[kind];
          return (
            <SegmentedRow
              key={kind}
              label={label}
              hint={body}
              value={String(wellness[kind])}
              options={Object.fromEntries(
                choices.map((minutes) => [String(minutes), intervalLabel(minutes)]),
              )}
              onChange={(minutes) => set({ [kind]: Number(minutes) })}
            />
          );
        })}
      </Group>
    </>
  );
}
