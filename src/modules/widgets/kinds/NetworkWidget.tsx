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
