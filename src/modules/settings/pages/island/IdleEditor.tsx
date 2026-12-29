import { X } from 'lucide-react';
import { useState } from 'react';
import { useMetricsSubscription } from '@/hooks/useMetrics';
import type { IdleItem, IdleLayout, IdleSlot } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { IdleView, idleWidth, ITEMS, usesMetrics } from '@/modules/island/IdleView';
import { updateSettings, useSettings } from '@/settings/store';
import { Button, Group, Row } from '../../controls';

const SLOTS: Record<IdleSlot, string> = { left: 'Left', center: 'Centre', right: 'Right' };
const EMPTY: IdleLayout = { left: 'none', center: 'none', right: 'none' };

/** Chooses what the island shows while nothing is going on. */
export function IdleEditor() {
  const layout = useSettings((settings) => settings.island.idle);
  const [slot, setSlot] = useState<IdleSlot>('left');
  const set = (idle: IdleLayout | null) => updateSettings({ island: { idle } });
  useMetricsSubscription(usesMetrics(layout));

  return (
    <Group title="Idle layout">
      <Row
        label="Customise the idle island"
        hint="Choose what appears on the left, in the centre and on the right, or None"
      >
        <Button onClick={() => set(EMPTY)}>Empty</Button>
        <Button onClick={() => set(null)}>Reset</Button>
      </Row>
      <div className="space-y-3 p-3">
        <div className="grid h-18 place-items-center rounded-xl bg-linear-to-r from-[#12283d] via-[#17212f] to-[#33231c]">
          <div
            className="h-9 rounded-full bg-black text-white shadow-lg"
            style={{ width: idleWidth(layout) }}
          >
            <IdleView layout={layout} marked={slot} />
          </div>
        </div>
        <div role="tablist" aria-label="Place" className="grid grid-cols-3 gap-2">
          {(Object.entries(SLOTS) as [IdleSlot, string][]).map(([name, label]) => (
            <div key={name} className="relative">
              <button
                type="button"
                role="tab"
                aria-selected={name === slot}
                className={cx(
                  'w-full rounded-xl border px-3 py-2 text-left transition-colors',
                  name === slot ? 'border-accent bg-accent/15' : 'border-line hover:bg-fill',
                )}
                onClick={() => setSlot(name)}
              >
                <span className="block text-[10px] font-semibold text-muted uppercase">
                  {label}
                </span>
                <span className="text-xs font-semibold">{ITEMS[layout[name]].label}</span>
              </button>
              {layout[name] !== 'none' && (
                <button
                  type="button"
                  aria-label={`Empty ${label}`}
                  className="absolute top-1.5 right-1.5 rounded p-1 text-muted hover:text-ink"
                  onClick={() => set({ ...layout, [name]: 'none' })}
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          ))}
        </div>
        <div
          role="radiogroup"
          aria-label={`Item for ${SLOTS[slot]}`}
          className="grid grid-cols-4 gap-1.5"
        >
          {(Object.entries(ITEMS) as [IdleItem, { label: string }][]).map(([item, { label }]) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={layout[slot] === item}
              className={cx(
                'truncate rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                layout[slot] === item
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-line hover:bg-fill',
              )}
              onClick={() => set({ ...layout, [slot]: item })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </Group>
  );
}
