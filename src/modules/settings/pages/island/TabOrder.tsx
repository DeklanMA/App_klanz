import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { Reorder, useDragControls } from 'framer-motion';
import type { IslandTab, TabId } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { moveTab, TABS } from '@/modules/island/tabs';
import { updateSettings, useSettings } from '@/settings/store';
import { Switch } from '@/ui/Switch';
import { Button, Group, Row } from '../../controls';

export function TabOrder() {
  const tabs = useSettings((settings) => settings.island.tabs);
  const set = (next: IslandTab[] | null) => updateSettings({ island: { tabs: next } });
  const order = tabs.map(({ id }) => id);

  return (
    <Group title="Tab order">
      <Row
        label="Arrange the island's tabs"
        hint="Drag them here or in the island itself; the first visible one opens by default"
      >
        <Button onClick={() => set(null)}>Reset</Button>
      </Row>
      <Reorder.Group
        axis="y"
        values={order}
        className="space-y-1.5 p-3"
        onReorder={(next) => set(next.flatMap((id) => tabs.filter((tab) => tab.id === id)))}
      >
        {tabs.map((tab, index) => (
          <TabRow
            key={tab.id}
            tab={tab}
            first={index === 0}
            last={index === tabs.length - 1}
            onMove={(step) => set(moveTab(tabs, index, step))}
            onToggle={(enabled) =>
              set(tabs.map((other) => (other === tab ? { ...tab, enabled } : other)))
            }
          />
        ))}
      </Reorder.Group>
    </Group>
  );
}

function TabRow(props: {
  tab: IslandTab;
  first: boolean;
  last: boolean;
  onMove: (step: -1 | 1) => void;
  onToggle: (enabled: boolean) => void;
}) {
  const { id, enabled } = props.tab;
  const { label, icon: Icon, tile } = TABS[id];
  // Only the handle drags, so that the page still scrolls by touch.
  const drag = useDragControls();
  return (
    <Reorder.Item<TabId>
      value={id}
      dragListener={false}
      dragControls={drag}
      className="flex items-center gap-2.5 rounded-lg border border-line bg-surface px-2 py-1.5"
    >
      <GripVertical
        className="size-4 cursor-grab touch-none text-muted"
        onPointerDown={(event) => drag.start(event)}
      />
      <span
        className={cx(
          'grid size-6 place-items-center rounded-md bg-linear-to-b text-white',
          tile,
          !enabled && 'opacity-40',
        )}
      >
        <Icon className="size-3.5" />
      </span>
      <span className={cx('flex-1 text-xs font-semibold', !enabled && 'text-muted')}>{label}</span>
      <Arrow label={`Move ${label} up`} disabled={props.first} onClick={() => props.onMove(-1)}>
        <ArrowUp className="size-3.5" />
      </Arrow>
      <Arrow label={`Move ${label} down`} disabled={props.last} onClick={() => props.onMove(1)}>
        <ArrowDown className="size-3.5" />
      </Arrow>
      <Switch label={`Show ${label}`} checked={enabled} onChange={props.onToggle} />
    </Reorder.Item>
  );
}

function Arrow(props: {
  label: string;
  disabled: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      disabled={props.disabled}
      className="grid size-6 place-items-center rounded-md border border-line hover:bg-fill disabled:opacity-30"
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}
