import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useHitRegion } from '@/hooks/useHitRegion';
import { useWindowOrigin } from '@/hooks/useWindowOrigin';
import { commands, run } from '@/ipc/commands';
import { on } from '@/ipc/events';
import type { App, SearchHit } from '@/ipc/types';
import { AppGrid } from './AppGrid';
import { Footer } from './Footer';
import { ResultRow } from './ResultRow';
import { useSearch } from './useSearch';

const LIST_ID = 'spotlight-results';

export default function Spotlight() {
  const { query, hits, search } = useSearch();
  const [selected, setSelected] = useState(0);
  const [visits, setVisits] = useState(0);
  const [apps, setApps] = useState<App[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const targets = useMemo(() => [panel], []);
  useWindowOrigin();
  useHitRegion(targets);

  const type = (next: string) => {
    setSelected(0);
    run(search(next));
  };

  useEffect(
    () =>
      on('spotlight:shown', () => {
        setSelected(0);
        setVisits((count) => count + 1);
        run(search(''));
        run(commands.listApps().then(setApps));
        input.current?.focus();
      }),
    [search],
  );

  const open = (hit: SearchHit | undefined, reveal = false) => {
    if (!hit) return;
    run(commands.hideSpotlight());
    run(reveal && hit.kind !== 'app' ? commands.revealItem(hit.id) : commands.openItem(hit.id));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const move = (step: number) => {
      if (hits.length > 0) setSelected((selected + step + hits.length) % hits.length);
    };
    switch (event.key) {
      case 'ArrowDown':
        move(1);
        break;
      case 'ArrowUp':
        move(-1);
        break;
      case 'Enter':
        open(hits[selected], event.ctrlKey);
        break;
      case 'Escape':
        run(commands.hideSpotlight());
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const isIdle = query.trim() === '';
  return (
    <div className="p-1">
      <div ref={panel} className="glass flex max-h-[470px] flex-col rounded-3xl">
        <label className="flex h-16 shrink-0 items-center gap-3.5 px-5">
          <Search className="size-5 text-muted" />
          <input
            ref={input}
            autoFocus
            type="text"
            role="combobox"
            aria-label="Search"
            aria-expanded={hits.length > 0}
            aria-controls={LIST_ID}
            aria-activedescendant={hits[selected] && `${LIST_ID}-${selected}`}
            spellCheck={false}
            placeholder="Search apps, files and folders"
            className="min-w-0 flex-1 bg-transparent font-display text-xl outline-none placeholder:text-muted"
            value={query}
            onChange={(event) => type(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </label>
        {isIdle && apps.length > 0 && (
          <AppGrid
            apps={apps}
            onOpen={({ id }) => {
              run(commands.hideSpotlight());
              run(commands.openItem(id));
            }}
          />
        )}
        {!isIdle && hits.length > 0 && (
          <ul
            id={LIST_ID}
            role="listbox"
            className="min-h-0 overflow-y-auto border-t border-line p-2"
          >
            {hits.map((hit, index) => (
              <ResultRow
                key={`${hit.kind}:${hit.id}`}
                id={`${LIST_ID}-${index}`}
                hit={hit}
                selected={index === selected}
                onSelect={() => setSelected(index)}
                onOpen={() => open(hit)}
              />
            ))}
          </ul>
        )}
        {!isIdle && hits.length === 0 && (
          <p className="border-t border-line p-5 text-muted">No results</p>
        )}
        {/* Starts over each time, so that no question is left open. */}
        <Footer key={visits} onDone={() => run(commands.hideSpotlight())} />
      </div>
    </div>
  );
}
