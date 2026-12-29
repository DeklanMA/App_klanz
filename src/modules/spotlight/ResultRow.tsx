import { useEffect, useRef } from 'react';
import type { SearchHit } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { AppIcon } from '@/ui/AppIcon';

interface Props {
  hit: SearchHit;
  id: string;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
}

export function ResultRow({ hit, id, selected, onSelect, onOpen }: Props) {
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  return (
    <li
      ref={ref}
      id={id}
      role="option"
      aria-selected={selected}
      className={cx(
        'flex h-11 items-center gap-3 rounded-xl px-2.5',
        selected && 'bg-accent text-on-accent',
      )}
      // Unlike "enter", "move" does not fire when keyboard scrolling slides
      // a row under a resting pointer.
      onPointerMove={onSelect}
      onClick={onOpen}
    >
      <AppIcon id={hit.id} folder={hit.kind === 'folder'} className="size-7 shrink-0" />
      <span className="shrink-0 truncate font-medium" style={{ maxWidth: '55%' }}>
        {hit.name}
      </span>
      <span className="min-w-0 flex-1 truncate text-right text-xs opacity-60">{hit.detail}</span>
    </li>
  );
}
