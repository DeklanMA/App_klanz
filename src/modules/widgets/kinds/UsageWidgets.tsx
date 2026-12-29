import { useMetricsStore } from '@/hooks/useMetrics';
import { formatBytes } from '@/lib/format';
import { Gauge } from './Gauge';

export function CpuWidget() {
  const cpu = useMetricsStore((state) => state.latest?.cpu ?? 0);
  return <Gauge label="CPU" percent={cpu} />;
}

export function MemoryWidget() {
  const memory = useMetricsStore((state) => state.latest?.memory);
  if (!memory?.total) return <Gauge label="RAM" percent={0} />;
  return (
    <Gauge
      label="RAM"
      percent={(memory.used / memory.total) * 100}
      detail={formatBytes(memory.used)}
    />
  );
}
