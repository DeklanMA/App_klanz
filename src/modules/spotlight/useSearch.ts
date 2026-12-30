import { useCallback, useMemo, useRef, useState } from 'react';
import { useClipboard } from '@/hooks/useClipboard';
import { commands } from '@/ipc/commands';
import type { SearchHit } from '@/ipc/types';
import { useSettings } from '@/settings/store';
import { convertMoney } from './smart/convertMoney';
import { recall } from './smart/recall';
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
  const snippets = useSettings((settings) => settings.snippets.items);
  const recording = useSettings((settings) => settings.clipboard.enabled);
  const clips = useClipboard();
  const recalled = useMemo(
    () => recall(query, { snippets, clips, recording }),
    [query, snippets, clips, recording],
  );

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

  const own = recalled.items.map(ofSuggestion);
  if (recalled.only) return { query, results: own, search };
  // Texts found by part of their name leave the apps in front.
  const apps = recalled.exact
    ? 0
    : others.filter((result) => result.kind === 'hit' && result.hit.kind === 'app').length;
  const results = [...first, ...others.slice(0, apps), ...own, ...others.slice(apps)];
  return { query, results, search };
}
