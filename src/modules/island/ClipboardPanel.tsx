import { Check, ClipboardList, Pin, Trash2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useClipboard } from '@/hooks/useClipboard';
import { assets } from '@/ipc/assets';
import { commands, run } from '@/ipc/commands';
import type { ClipboardItem } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { formatAgo } from '@/lib/format';
import { updateSettings, useSettings } from '@/settings/store';
import { EmptyState, PanelButton } from './EmptyState';

export function ClipboardPanel() {
  const enabled = useSettings((settings) => settings.clipboard.enabled);
  const items = useClipboard();
  const [copied, setCopied] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    if (copied === null) return;
    const timer = window.setTimeout(() => setCopied(null), 1_200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!enabled && items.length === 0) {
    return (
      <EmptyState icon={ClipboardList}>
        Keeps what you copy, except passwords
        <PanelButton onClick={() => updateSettings({ clipboard: { enabled: true } })}>
          Turn on
        </PanelButton>
      </EmptyState>
    );
  }
  if (items.length === 0) return <EmptyState icon={ClipboardList}>Nothing copied yet</EmptyState>;

  // Sorting is stable, so both groups stay in order.
  const sorted = [...items].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  return (
    <ul className="h-full space-y-1 overflow-y-auto pr-1">
      {sorted.map((item) => (
        <li
          key={item.id}
          className="group flex items-center gap-1 rounded-xl bg-white/6 pr-1.5 hover:bg-white/12"
        >
          <button
            type="button"
            title="Copy again"
            className="flex h-9 min-w-0 flex-1 items-center gap-2.5 px-3 text-left"
            onClick={() => run(commands.copyClip(item.id).then(() => setCopied(item.id)))}
          >
            <Preview item={item} />
            <span className="shrink-0 text-[10px] text-white/45">
              {copied === item.id ? (
                <Check className="size-3.5 text-green-400" />
              ) : (
                formatAgo(item.at, Math.max(now, item.at))
              )}
            </span>
          </button>
          <RowButton
            label={item.pinned ? 'Unpin' : 'Pin'}
            active={item.pinned}
            onClick={() => run(commands.pinClip(item.id, !item.pinned))}
          >
            <Pin className={cx('size-3', item.pinned && 'fill-current')} />
          </RowButton>
          <RowButton label="Remove" onClick={() => run(commands.removeClip(item.id))}>
            <Trash2 className="size-3" />
          </RowButton>
        </li>
      ))}
    </ul>
  );
}

function Preview({ item }: { item: ClipboardItem }) {
  if (item.kind === 'image') {
    return (
      <span className="min-w-0 flex-1">
        <img src={assets.clip(item.id)} alt="Copied picture" className="h-7 max-w-32 rounded" />
      </span>
    );
  }
  return (
    <span className={cx('min-w-0 flex-1 truncate text-xs', item.kind === 'link' && 'text-sky-300')}>
      {item.text.trim().slice(0, 200)}
    </span>
  );
}

export function RowButton(props: {
  label: string;
  active?: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      className={cx(
        'grid size-6 shrink-0 place-items-center rounded-lg transition-opacity hover:bg-white/15 focus-visible:opacity-100',
        props.active ? 'text-accent' : 'text-white/60 opacity-0 group-hover:opacity-100',
      )}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}
