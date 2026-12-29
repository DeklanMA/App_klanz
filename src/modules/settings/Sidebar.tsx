import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { commands, run } from '@/ipc/commands';
import { cx } from '@/lib/cx';
import { LauncherIcon } from '@/modules/dock/LauncherIcon';
import { Tile } from './controls';
import { GROUPS, searchSettings, SETUP, type PageId, type PageInfo } from './sections';

interface Props {
  selected: PageId;
  onSelect: (page: PageId) => void;
}

export function Sidebar({ selected, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const results = searchSettings(query);
  const item = (page: PageInfo) => (
    <PageButton
      key={page.id}
      page={page}
      active={page.id === selected}
      onClick={() => onSelect(page.id)}
    />
  );

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-line bg-raised/40 p-2.5">
      <div className="flex items-center gap-2.5 px-1.5 pt-2 pb-3">
        <span className="size-8">
          <LauncherIcon />
        </span>
        <span className="leading-tight">
          <span className="block text-sm font-bold">Klanz</span>
          <span className="block text-[11px] text-muted">Desktop layer for Windows</span>
        </span>
      </div>
      <SearchField value={query} onChange={setQuery} />
      <nav className="mt-2.5 min-h-0 flex-1 overflow-y-auto">
        {query.trim() ? (
          <ul>
            {results.map(({ page, label }) => (
              <li key={`${page.id} ${label}`}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-fill"
                  onClick={() => {
                    onSelect(page.id);
                    setQuery('');
                  }}
                >
                  <Tile page={page} />
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-xs">{label}</span>
                    <span className="block truncate text-[10px] text-muted">{page.name}</span>
                  </span>
                </button>
              </li>
            ))}
            {results.length === 0 && (
              <li className="py-4 text-center text-xs text-muted">Nothing found</li>
            )}
          </ul>
        ) : (
          <>
            {item(SETUP)}
            {GROUPS.map(({ title, pages }) => (
              <section key={title} className="mt-2.5 border-t border-line pt-2.5">
                <h2 className="mb-1 px-2 text-[10px] font-semibold tracking-wide text-muted uppercase">
                  {title}
                </h2>
                {pages.map(item)}
              </section>
            ))}
          </>
        )}
      </nav>
      <button
        type="button"
        className="mt-2.5 rounded-lg border border-line py-1.5 text-xs text-muted transition-colors hover:bg-fill hover:text-ink"
        onClick={() => run(commands.runAction('klanz:quit'))}
      >
        Quit Klanz
      </button>
    </aside>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <label className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 focus-within:border-accent">
      <Search className="size-3.5 text-muted" />
      <input
        ref={input}
        type="text"
        aria-label="Search settings"
        placeholder="Search settings…"
        className="min-w-0 flex-1 bg-transparent text-xs outline-none"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && onChange('')}
      />
      <kbd className="rounded border border-line px-1 font-sans text-[10px] text-muted">Ctrl F</kbd>
    </label>
  );
}

function PageButton(props: { page: PageInfo; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-current={props.active ? 'page' : undefined}
      className={cx(
        'mb-0.5 flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs font-medium transition-colors',
        props.active ? 'bg-accent text-on-accent' : 'hover:bg-fill',
      )}
      onClick={props.onClick}
    >
      <Tile page={props.page} />
      {props.page.name}
    </button>
  );
}
