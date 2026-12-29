import { ArrowDown, ArrowUp } from 'lucide-react';
import { type ReactNode } from 'react';
import { HISTORY_LENGTH, useMetricsStore } from '@/hooks/useMetrics';
import { usePolled } from '@/hooks/usePolled';
import { commands, run } from '@/ipc/commands';
import { formatBytes, formatRate, formatUptime } from '@/lib/format';
import { cx } from '@/lib/cx';
import { AppIcon } from '@/ui/AppIcon';
import { Pill, Title } from './parts';

const PROGRAMS_INTERVAL = 3000;
const INFO_INTERVAL = 30_000;
const NEARLY_FULL = 90;

/** The dock's status area keeps the metrics flowing. */
export function MonitorPanel({ close }: { close: () => void }) {
  const metrics = useMetricsStore((state) => state.latest);
  const history = useMetricsStore((state) => state.history);
  const [info] = usePolled(commands.systemInfo, INFO_INTERVAL);
  const [programs] = usePolled(commands.getPrograms, PROGRAMS_INTERVAL);

  const memory = metrics?.memory;
  const memoryPercent = memory ? (memory.used / memory.total) * 100 : 0;
  const diskPercent = info ? (info.diskUsed / info.diskTotal) * 100 : 0;
  const most = programs?.[0]?.memory ?? 1;

  return (
    <div className="w-80 p-3">
      <Title
        side={
          <Pill
            onClick={() => {
              run(commands.runAction('taskmgr.exe'));
              close();
            }}
          >
            Task Manager
          </Pill>
        }
      >
        System Monitor
        {info && (
          <span className="ml-2 text-[11px] font-medium text-white/60">
            Up {formatUptime(info.uptimeSeconds)}
          </span>
        )}
      </Title>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <Card label="Memory" value={`${Math.round(memoryPercent)}%`}>
          <p className="mb-1.5 text-[11px] text-white/60">
            {memory && `${formatBytes(memory.used)} / ${formatBytes(memory.total)}`}
          </p>
          <Bar percent={memoryPercent} />
        </Card>
        <Card label="CPU" value={`${Math.round(metrics?.cpu ?? 0)}%`}>
          <CpuHistory values={history.map(({ cpu }) => cpu)} />
        </Card>
        <Card label="Network">
          <p className="flex items-center gap-1.5 text-xs font-semibold tabular-nums">
            <ArrowDown className="size-3 text-emerald-300" />
            {formatRate(metrics?.network.down ?? 0)}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold tabular-nums">
            <ArrowUp className="size-3 text-sky-300" />
            {formatRate(metrics?.network.up ?? 0)}
          </p>
        </Card>
        <Card label="Storage (C:)" value={`${Math.round(diskPercent)}%`}>
          <p className="mb-1.5 text-[11px] text-white/60">
            {info && `${formatBytes(info.diskTotal - info.diskUsed)} free`}
          </p>
          <Bar percent={diskPercent} warn={diskPercent >= NEARLY_FULL} />
        </Card>
      </div>
      <h3 className="mt-3 mb-1.5 text-[10px] font-semibold tracking-wide text-white/55 uppercase">
        Top memory apps
      </h3>
      <ul className="flex flex-col gap-1">
        {programs?.map(({ id, name, processes, memory }) => (
          <li
            key={id}
            className="relative flex items-center gap-2 overflow-hidden rounded-lg bg-white/6 px-2 py-1.5 text-xs font-semibold"
          >
            <span
              className="absolute inset-y-0 left-0 bg-sky-400/20 transition-[width] duration-500"
              style={{ width: `${(memory / most) * 70}%` }}
            />
            <AppIcon id={id} className="relative size-4" />
            <span className="relative min-w-0 truncate">{name}</span>
            {processes > 1 && (
              <span className="relative text-[10px] text-white/50">×{processes}</span>
            )}
            <span className="relative ml-auto whitespace-nowrap tabular-nums">
              {formatBytes(memory)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Card(props: { label: string; value?: string; children: ReactNode }) {
  return (
    <section className="glass-card flex h-20 flex-col p-2.5">
      <h3 className="mb-auto flex items-baseline justify-between text-[11px] font-medium text-white/75">
        {props.label}
        <span className="text-sm font-bold text-white tabular-nums">{props.value}</span>
      </h3>
      {props.children}
    </section>
  );
}

function Bar({ percent, warn = false }: { percent: number; warn?: boolean }) {
  return (
    <div className="h-1 overflow-hidden rounded-full bg-white/15">
      <div
        className={cx(
          'h-full rounded-full transition-[width] duration-500',
          warn ? 'bg-[#ff453a]' : 'bg-linear-to-r from-sky-400 to-emerald-400',
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function CpuHistory({ values }: { values: number[] }) {
  const x = (index: number) =>
    ((HISTORY_LENGTH - values.length + index) / (HISTORY_LENGTH - 1)) * 100;
  const line = values.map((value, index) => `${x(index)},${29 - value * 0.28}`).join(' ');
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-full" aria-hidden>
      {values.length > 1 && (
        <>
          <polygon points={`${x(0)},30 ${line} 100,30`} className="fill-sky-400/20" />
          <polyline
            points={line}
            fill="none"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            className="stroke-sky-400"
          />
        </>
      )}
    </svg>
  );
}
