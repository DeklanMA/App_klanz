import { useEffect, useState } from 'react';
import { useNow } from '@/hooks/useNow';
import { commands, run } from '@/ipc/commands';
import type { SystemInfo } from '@/ipc/types';
import { formatBytes, formatUptime } from '@/lib/format';

function useSystemInfo() {
  const minute = useNow('minute');
  const [info, setInfo] = useState<SystemInfo | null>(null);

  useEffect(() => run(commands.systemInfo().then(setInfo)), [minute]);
  return info;
}

export function SystemWidget() {
  const info = useSystemInfo();

  if (!info) return null;
  const rows = [
    ['System', info.os],
    ['Processor', info.cpu],
    ['Memory', formatBytes(info.memory)],
    ['Disk C:', `${formatBytes(info.diskUsed)} of ${formatBytes(info.diskTotal)}`],
    ['Uptime', formatUptime(info.uptimeSeconds)],
  ];
  return (
    <div className="flex h-full flex-col p-4">
      <h2 className="mb-2 truncate font-semibold">{info.host}</h2>
      <dl className="grid min-h-0 flex-1 grid-cols-[auto_1fr] content-between gap-x-4 text-xs">
        {rows.map(([term, value]) => (
          <div key={term} className="col-span-2 grid grid-cols-subgrid">
            <dt className="text-muted">{term}</dt>
            <dd className="truncate text-right tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** How full the disk is and how long the computer has been on. */
export function SystemSummary() {
  const info = useSystemInfo();
  if (!info) return null;
  return (
    <div className="flex h-full flex-col justify-between p-[9cqmin] text-[max(10px,8cqmin)]">
      <div>
        <h2 className="truncate font-semibold">{info.host}</h2>
        <p className="text-muted">Up {formatUptime(info.uptimeSeconds)}</p>
      </div>
      <div>
        <p className="font-display text-[15cqmin] leading-tight font-semibold tabular-nums">
          {formatBytes(info.diskTotal - info.diskUsed)}
        </p>
        <p className="mb-[4cqmin] text-muted">free on C:</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-fill">
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${(info.diskUsed / Math.max(1, info.diskTotal)) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
