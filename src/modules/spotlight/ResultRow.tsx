import { useEffect, useRef } from 'react';
import { cx } from '@/lib/cx';
import { AppIcon } from '@/ui/AppIcon';
import type { Result } from './useSearch';

interface Props {
  result: Result;
  id: string;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
}

export function ResultRow({ result, id, selected, onSelect, onOpen }: Props) {
  const ref = useRef<HTMLLIElement>(null);
  const { title, detail } =
    result.kind === 'hit'
      ? { title: result.hit.name, detail: result.hit.detail }
      : result.suggestion;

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
      {result.kind === 'hit' ? (
        <AppIcon
          id={result.hit.id}
          folder={result.hit.kind === 'folder'}
          className="size-7 shrink-0"
        />
      ) : result.suggestion.image ? (
        <img
          src={result.suggestion.image}
          alt=""
          className="size-7 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <span
          className={cx(
            'grid size-7 shrink-0 place-items-center rounded-lg',
            selected ? 'bg-white/20' : 'bg-accent text-on-accent',
          )}
        >
          <result.suggestion.icon className="size-4" />
        </span>
      )}
      <span
        className="shrink-0 truncate font-medium"
        style={{ maxWidth: result.kind === 'hit' ? '55%' : '70%' }}
      >
        {title}
      </span>
      <span className="min-w-0 flex-1 truncate text-right text-xs opacity-60">{detail}</span>
    </li>
  );
}
