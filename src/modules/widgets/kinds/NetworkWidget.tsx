import { ArrowDown, ArrowUp } from 'lucide-react';
import { HISTORY_LENGTH, useMetricsStore } from '@/hooks/useMetrics';
import { formatRate } from '@/lib/format';
import { Sparkline } from './Sparkline';

/** Two charts rather than one: uploads would vanish next to downloads. */
export function NetworkWidget() {
  const history = useMetricsStore((state) => state.history);
  const shared = { slots: HISTORY_LENGTH, format: formatRate };
  return (
    <div className="flex h-full gap-5 p-4">
      <Sparkline {...shared} label="Down" values={history.map(({ network }) => network.down)} />
      <Sparkline {...shared} label="Up" values={history.map(({ network }) => network.up)} />
    </div>
  );
}

export function NetworkSpeed() {
  const network = useMetricsStore((state) => state.latest?.network);
  const rows = [
    { name: 'Down', icon: ArrowDown, value: network?.down ?? 0 },
    { name: 'Up', icon: ArrowUp, value: network?.up ?? 0 },
  ];
  return (
    <dl className="flex h-full flex-col justify-center gap-[9cqmin] px-[9cqmin]">
      {rows.map(({ name, icon: Icon, value }) => (
        <div key={name} className="flex items-center gap-[6cqmin]">
          <dt
            aria-label={name}
            className="grid size-[24cqmin] shrink-0 place-items-center rounded-full bg-accent/20 text-accent"
          >
            <Icon className="size-[13cqmin]" />
          </dt>
          <dd className="font-display text-[max(12px,12cqmin)] font-semibold whitespace-nowrap tabular-nums">
            {formatRate(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
