import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useHitRegion } from '@/hooks/useHitRegion';
import { useWindowOrigin } from '@/hooks/useWindowOrigin';
import { commands, run } from '@/ipc/commands';
import { on } from '@/ipc/events';
import type { App } from '@/ipc/types';
import { useSettings } from '@/settings/store';
import { AppGrid } from './AppGrid';
import { Footer } from './Footer';
import { ResultRow } from './ResultRow';
import { perform } from './smart/perform';
import { useSearch, type Result } from './useSearch';

const LIST_ID = 'spotlight-results';

export default function Spotlight() {
  const { query, results, search } = useSearch();
  const settings = useSettings((all) => all);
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

  const open = (result: Result | undefined, reveal = false) => {
    if (!result) return;
    if (result.kind === 'suggestion') {
      if (result.suggestion.action.type === 'none') return;
      // Only a focused window may use the clipboard, so hiding comes last.
      run(perform(result.suggestion.action, settings).finally(commands.hideSpotlight));
      return;
    }
    const { hit } = result;
    run(commands.hideSpotlight());
    run(reveal && hit.kind !== 'app' ? commands.revealItem(hit.id) : commands.openItem(hit.id));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const move = (step: number) => {
      if (results.length > 0) {
        setSelected((selected + step + results.length) % results.length);
      }
    };
    switch (event.key) {
      case 'ArrowDown':
        move(1);
        break;
      case 'ArrowUp':
        move(-1);
        break;
      case 'Enter':
        open(results[selected], event.ctrlKey);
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
            aria-expanded={results.length > 0}
            aria-controls={LIST_ID}
            aria-activedescendant={results[selected] && `${LIST_ID}-${selected}`}
            spellCheck={false}
            placeholder="Search, calculate or add an event"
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
        {!isIdle && results.length > 0 && (
          <ul
            id={LIST_ID}
            role="listbox"
            className="min-h-0 overflow-y-auto border-t border-line p-2"
          >
            {results.map((result, index) => (
              <ResultRow
                key={result.key}
                id={`${LIST_ID}-${index}`}
                result={result}
                selected={index === selected}
                onSelect={() => setSelected(index)}
                onOpen={() => open(result)}
              />
            ))}
          </ul>
        )}
        {!isIdle && results.length === 0 && (
          <p className="border-t border-line p-5 text-muted">No results</p>
        )}
        {/* Starts over each time, so that no question is left open. */}
        <Footer key={visits} onDone={() => run(commands.hideSpotlight())} />
      </div>
    </div>
  );
}
