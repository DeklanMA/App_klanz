import type { Snippet } from '@/ipc/types';

/** Adds a text, or replaces the one of the same name. */
export function keepSnippet(items: Snippet[], next: Pick<Snippet, 'name' | 'text'>): Snippet[] {
  const { name, text } = next;
  const same = (item: Snippet) => item.name.toLowerCase() === name.toLowerCase();
  return items.some(same)
    ? items.map((item) => (same(item) ? { ...item, name, text } : item))
    : [...items, { id: crypto.randomUUID(), name, text }];
}
