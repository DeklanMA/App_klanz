import { useCallback, useRef, useState } from 'react';
import { commands } from '@/ipc/commands';
import type { SearchHit } from '@/ipc/types';
import { convertMoney } from './smart/convertMoney';
import { suggest, type Suggestion } from './smart/suggest';

export type Result =
  | { kind: 'hit'; key: string; hit: SearchHit }
  | { kind: 'suggestion'; key: string; suggestion: Suggestion };

const ofSuggestion = (suggestion: Suggestion): Result => ({
  kind: 'suggestion',
  key: suggestion.id,
  suggestion,
});

/** Searches as the user types, ignoring answers to outdated queries. */
export function useSearch() {
  const [query, setQuery] = useState('');
  const [first, setFirst] = useState<Result[]>([]);
  /** Guesses arrive with the hits; before, Enter would take them for one. */
  const [others, setOthers] = useState<Result[]>([]);
  const latest = useRef(0);

  const search = useCallback(async (next: string) => {
    const request = ++latest.current;
    const suggestions = suggest(next, new Date());
    const money = convertMoney(next);
    const show = (more: Suggestion[]) =>
      setFirst([...suggestions.first, ...more].map(ofSuggestion));
    setQuery(next);
    show(money ? [money.waiting] : []);
    void money?.answer.then((answer) => {
      if (request === latest.current) show([answer]);
    });
    const hits = next.trim() ? await commands.search(next) : [];
    if (request !== latest.current) return;
    setOthers([
      ...hits.map((hit): Result => ({ kind: 'hit', key: `${hit.kind}:${hit.id}`, hit })),
      ...suggestions.last.map(ofSuggestion),
    ]);
  }, []);

  return { query, results: [...first, ...others], search };
}
