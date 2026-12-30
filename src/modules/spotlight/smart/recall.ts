/** Finds what was copied or written down before. */

import { ClipboardCheck, ClipboardList, Image, Link, Pin, TextQuote, Type } from 'lucide-react';
import { assets } from '@/ipc/assets';
import type { ClipboardItem, Snippet } from '@/ipc/types';
import type { Suggestion } from './suggest';

export interface Library {
  snippets: Snippet[];
  clips: ClipboardItem[];
  /** Whether what is copied is kept at all. */
  recording: boolean;
}

export interface Recalled {
  items: Suggestion[];
  /** The text asks for nothing else. */
  only: boolean;
  /** It is the full name of a text. */
  exact: boolean;
}

/** Room for apps such as Clipchamp, until a space is typed. */
const PREVIEW = 5;
const MAX_ITEMS = 30;
const MIN_NAME = 2;
const SAVE = /^(?:simpan|save|snippet|teks) ([^:]{1,60}):\s*(\S[\s\S]*)$/i;
const CLIPS = /^(?:clip|clipboard|salinan)(\s.*)?$/i;
const SNIPPETS = /^(?:snippets?|teks)(\s.*)?$/i;

export function recall(text: string, library: Library): Recalled {
  const query = text.trimStart();
  const [, name = '', saved = ''] = SAVE.exec(query) ?? [];
  if (name.trim()) {
    return { items: [offerToSave(name.trim(), saved.trim())], only: true, exact: true };
  }

  const clips = CLIPS.exec(query);
  if (clips) return list(clips[1], findClips(library, clips[1] ?? ''));
  const snippets = SNIPPETS.exec(query);
  if (snippets) {
    const wanted = words(snippets[1] ?? '');
    const found = library.snippets.filter(({ name, text }) => contains(`${name} ${text}`, wanted));
    return list(snippets[1], found.length > 0 ? found.map(ofSnippet) : [HOW_TO_SAVE]);
  }

  const wanted = query.trim().toLowerCase();
  if (wanted.length < MIN_NAME) return { items: [], only: false, exact: false };
  const found = library.snippets.filter(({ name }) =>
    ` ${name.toLowerCase()}`.includes(` ${wanted}`),
  );
  const exact = found.filter(({ name }) => name.toLowerCase() === wanted);
  return {
    items: (exact.length > 0 ? exact : found).slice(0, PREVIEW).map(ofSnippet),
    only: false,
    exact: exact.length > 0,
  };
}

const list = (rest: string | undefined, items: Suggestion[]): Recalled => ({
  items: items.slice(0, rest === undefined ? PREVIEW : MAX_ITEMS),
  only: rest !== undefined,
  exact: true,
});

const words = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean);
const contains = (text: string, wanted: string[]) => {
  const lower = text.toLowerCase();
  return wanted.every((word) => lower.includes(word));
};
const oneLine = (text: string) => text.slice(0, 300).replace(/\s+/g, ' ').trim();

function findClips({ clips, recording }: Library, rest: string): Suggestion[] {
  const wanted = words(rest);
  const found = clips
    .filter(({ kind, text }) => contains(kind === 'image' ? 'image gambar' : text, wanted))
    // Sorting is stable, so both groups stay in order.
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  if (found.length > 0) return found.map(ofClip);
  if (!recording) {
    return [
      {
        id: 'clips-off',
        icon: ClipboardCheck,
        title: 'Turn on clipboard history',
        detail: 'Keeps what you copy from now on, except passwords',
        action: { type: 'recordClips' },
      },
    ];
  }
  return [
    {
      id: 'clips-none',
      icon: ClipboardList,
      title: wanted.length > 0 ? 'Nothing copied matches' : 'Nothing copied yet',
      detail: 'Clipboard history',
      action: { type: 'none' },
    },
  ];
}

const KINDS = { text: Type, link: Link, image: Image };

const ofClip = ({ id, kind, text, pinned }: ClipboardItem): Suggestion => ({
  id: `clip:${id}`,
  icon: pinned ? Pin : KINDS[kind],
  image: kind === 'image' ? assets.clip(id) : undefined,
  title: kind === 'image' ? 'Picture' : oneLine(text),
  detail: pinned ? 'Pinned · Enter copies' : 'Enter copies',
  action: { type: 'clip', id },
});

const ofSnippet = ({ id, name, text }: Snippet): Suggestion => ({
  id: `snippet:${id}`,
  icon: TextQuote,
  title: name,
  detail: `${oneLine(text).slice(0, 60)} · Enter copies`,
  action: { type: 'copy', text },
});

const offerToSave = (name: string, text: string): Suggestion => ({
  id: 'save-snippet',
  icon: TextQuote,
  title: `Save “${name}”`,
  detail: oneLine(text),
  action: { type: 'snippet', name, text },
});

const HOW_TO_SAVE: Suggestion = {
  id: 'snippets-none',
  icon: TextQuote,
  title: 'No quick texts found',
  detail: 'Add one with “save address: Main Street 1”',
  action: { type: 'none' },
};
