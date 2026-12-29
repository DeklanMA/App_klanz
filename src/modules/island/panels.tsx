import { ArrowDownToLine, BellOff } from 'lucide-react';
import { commands, run } from '@/ipc/commands';
import type { Download, Notification, QuickAction } from '@/ipc/types';
import { formatBytes, formatRate } from '@/lib/format';
import { ActionIcon } from './actionIcons';
import { EmptyState } from './EmptyState';

export function NotificationList({ notifications }: { notifications: Notification[] }) {
  if (notifications.length === 0) {
    return <EmptyState icon={BellOff}>No new notifications</EmptyState>;
  }
  return (
    <ul className="h-full space-y-1.5 overflow-y-auto pr-1">
      {notifications.map(({ id, app, title, body }) => (
        <li key={id} className="rounded-xl bg-white/6 px-3 py-2">
          <p className="truncate font-semibold">
            {title} <span className="ml-1 text-[11px] font-normal text-white/45">{app}</span>
          </p>
          {body && <p className="truncate text-xs text-white/65">{body}</p>}
        </li>
      ))}
    </ul>
  );
}

export function DownloadList({ downloads }: { downloads: Download[] }) {
  if (downloads.length === 0) {
    return <EmptyState icon={ArrowDownToLine}>No active downloads</EmptyState>;
  }
  return (
    <ul className="h-full space-y-1.5 overflow-y-auto pr-1">
      {downloads.map(({ name, bytes, bytesPerSecond }, index) => (
        <li
          key={name ?? index}
          className="flex items-center gap-3 rounded-xl bg-white/6 px-3 py-2.5"
        >
          <ArrowDownToLine className="size-4 shrink-0 text-accent" />
          <span className="min-w-0 flex-1 truncate">{name ?? 'Downloading'}</span>
          <span className="text-xs text-white/60 tabular-nums">
            {formatBytes(bytes)} · {formatRate(bytesPerSecond)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ActionGrid({ actions, onDone }: { actions: QuickAction[]; onDone: () => void }) {
  return (
    <div className="grid h-full grid-cols-5 content-center gap-y-2">
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl py-1.5 transition-colors hover:bg-white/10"
          onClick={() => {
            run(commands.runAction(action.target));
            onDone();
          }}
        >
          <span className="grid size-9 place-items-center rounded-full bg-white/12">
            <ActionIcon name={action.icon} className="size-4" />
          </span>
          <span className="max-w-full truncate px-1 text-[11px] text-white/70">{action.label}</span>
        </button>
      ))}
    </div>
  );
}
