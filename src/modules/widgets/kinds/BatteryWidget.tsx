import { PlugZap } from 'lucide-react';
import type { ComponentType } from 'react';
import { useMetricsStore } from '@/hooks/useMetrics';
import { Bar } from './Bar';
import { Gauge } from './Gauge';
import { WidgetMessage } from './WidgetMessage';

type Meter = ComponentType<{ label: string; percent: number; detail?: string }>;

function Battery({ as: Meter }: { as: Meter }) {
  const metrics = useMetricsStore((state) => state.latest);
  if (metrics && !metrics.battery) {
    return <WidgetMessage icon={PlugZap}>No battery in this PC</WidgetMessage>;
  }
  const battery = metrics?.battery;
  return (
    <Meter
      label="Battery"
      percent={battery?.percent ?? 0}
      detail={battery?.charging ? 'Charging' : undefined}
    />
  );
}

export const BatteryWidget = () => <Battery as={Gauge} />;
export const BatteryBar = () => <Battery as={Bar} />;
