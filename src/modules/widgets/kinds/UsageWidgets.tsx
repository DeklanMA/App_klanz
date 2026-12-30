import { HISTORY_LENGTH, useMetricsStore } from '@/hooks/useMetrics';
import type { Metrics } from '@/ipc/types';
import { formatBytes } from '@/lib/format';
import { Bar } from './Bar';
import { Gauge } from './Gauge';
import { Sparkline } from './Sparkline';

const memoryPercent = ({ memory }: Metrics) =>
  memory.total ? (memory.used / memory.total) * 100 : 0;
const formatPercent = (value: number) => `${Math.round(value)}%`;

function useCpu() {
  return { label: 'CPU', percent: useMetricsStore((state) => state.latest?.cpu ?? 0) };
}

function useMemory() {
  const latest = useMetricsStore((state) => state.latest);
  return {
    label: 'RAM',
    percent: latest ? memoryPercent(latest) : 0,
    detail: latest ? formatBytes(latest.memory.used) : undefined,
  };
}

export const CpuWidget = () => <Gauge {...useCpu()} />;
export const CpuBar = () => <Bar {...useCpu()} />;
export const MemoryWidget = () => <Gauge {...useMemory()} />;
export const MemoryBar = () => <Bar {...useMemory()} />;

function Graph({ label, read }: { label: string; read: (metrics: Metrics) => number }) {
  const history = useMetricsStore((state) => state.history);
  return (
    <div className="flex h-full p-4">
      <Sparkline
        label={label}
        values={history.map(read)}
        slots={HISTORY_LENGTH}
        scale={100}
        format={formatPercent}
      />
    </div>
  );
}

export const CpuGraph = () => <Graph label="CPU" read={({ cpu }) => cpu} />;
export const MemoryGraph = () => <Graph label="RAM" read={memoryPercent} />;
