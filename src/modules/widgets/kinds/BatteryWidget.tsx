import { PlugZap } from 'lucide-react';
import { useMetricsStore } from '@/hooks/useMetrics';
import { Gauge } from './Gauge';
import { WidgetMessage } from './WidgetMessage';

export function BatteryWidget() {
  const metrics = useMetricsStore((state) => state.latest);
  if (metrics && !metrics.battery) {
    return <WidgetMessage icon={PlugZap}>No battery in this PC</WidgetMessage>;
  }
  const battery = metrics?.battery;
  return (
    <Gauge
      label="Battery"
      percent={battery?.percent ?? 0}
      detail={battery?.charging ? 'Charging' : undefined}
    />
  );
}
