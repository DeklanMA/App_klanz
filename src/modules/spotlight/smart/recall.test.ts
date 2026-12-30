import { describe, expect, it } from 'vitest';
import type { ClipboardItem } from '@/ipc/types';
import { keepSnippet } from '@/lib/snippets';
import { recall, type Library } from './recall';

const clip = (id: string, text: string, pinned = false): ClipboardItem => ({
  id,
  kind: text ? 'text' : 'image',
  text,
  pinned,
  at: 0,
});
const library: Library = {
  recording: true,
  clips: [clip('1', 'Invoice 42\nfor Ana'), clip('2', ''), clip('3', 'pinned note', true)],
  snippets: [
    { id: 'a', name: 'Rekening BCA', text: '123' },
    { id: 'b', name: 'Alamat', text: 'Jalan 1' },
  ],
};
const find = (text: string, from = library) => {
  const { items, only, exact } = recall(text, from);
  return { ids: items.map(({ id }) => id), only, exact };
};

describe('recall', () => {
  it('lists what was copied, pinned first', () => {
    expect(find('clip')).toEqual({ ids: ['clip:3', 'clip:1', 'clip:2'], only: false, exact: true });
    expect(find('clip ana invoice')).toEqual({ ids: ['clip:1'], only: true, exact: true });
    expect(find('clip gambar').ids).toEqual(['clip:2']);
    expect(find('clip nothing').ids).toEqual(['clips-none']);
    expect(find('clipchamp').ids).toEqual([]);
  });

  it('offers to start recording', () => {
    expect(find('clip', { ...library, clips: [], recording: false }).ids).toEqual(['clips-off']);
  });

  it('finds texts by the start of a word in their name', () => {
    expect(find('rek')).toEqual({ ids: ['snippet:a'], only: false, exact: false });
    expect(find('bca').ids).toEqual(['snippet:a']);
    expect(find('alamat')).toEqual({ ids: ['snippet:b'], only: false, exact: true });
    expect(find('ening').ids).toEqual([]);
    expect(find('teks').ids).toEqual(['snippet:a', 'snippet:b']);
  });

  it('saves a text under a name', () => {
    expect(recall('simpan kantor: Jalan 2: lantai 3', library).items[0]?.action).toEqual({
      type: 'snippet',
      name: 'kantor',
      text: 'Jalan 2: lantai 3',
    });
    expect(find('simpan kantor:').ids).toEqual([]);
  });
});

describe('keepSnippet', () => {
  it('replaces the text of the same name', () => {
    const next = keepSnippet(library.snippets, { name: 'alamat', text: 'New' });
    expect(next).toHaveLength(2);
    expect(next[1]).toEqual({ id: 'b', name: 'alamat', text: 'New' });
    expect(keepSnippet(next, { name: 'x', text: 'y' })).toHaveLength(3);
  });
});
