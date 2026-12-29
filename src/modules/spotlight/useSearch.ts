import { useCallback, useRef, useState } from 'react';
import { commands } from '@/ipc/commands';
import type { SearchHit } from '@/ipc/types';

/** Searches as the user types, ignoring answers to outdated queries. */
export function useSearch() {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const latest = useRef(0);

  const search = useCallback(async (next: string) => {
    const request = ++latest.current;
    setQuery(next);
    const found = next.trim() ? await commands.search(next) : [];
    if (request === latest.current) setHits(found);
  }, []);

  return { query, hits, search };
}
