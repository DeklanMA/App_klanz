import { useEffect, useState } from 'react';
import { useNow } from '@/hooks/useNow';
import { commands, run } from '@/ipc/commands';
import type { SystemInfo } from '@/ipc/types';
import { formatBytes, formatUptime } from '@/lib/format';

export function SystemWidget() {
  const minute = useNow('minute');
  const [info, setInfo] = useState<SystemInfo | null>(null);

  useEffect(() => run(commands.systemInfo().then(setInfo)), [minute]);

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
