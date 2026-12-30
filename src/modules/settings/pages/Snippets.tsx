import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Snippet } from '@/ipc/types';
import { keepSnippet } from '@/lib/snippets';
import { updateSettings, useSettings } from '@/settings/store';
import { Group, inputClass, Row } from '../controls';

const MAX_LENGTH = 5000;

/** Texts to find by name in Spotlight. */
export function Snippets() {
  const items = useSettings((settings) => settings.snippets.items);
  const [editing, setEditing] = useState<Snippet | null>(null);
  const save = (next: Snippet[]) => updateSettings({ snippets: { items: next } });

  return (
    <Group title="Quick texts">
      {items.map((item) => (
        <Row
          key={item.id}
          label={item.name}
          hint={<span className="line-clamp-2 break-words">{item.text}</span>}
        >
          <button
            type="button"
            aria-label={`Edit ${item.name}`}
            className="rounded-lg p-1.5 text-muted hover:bg-fill hover:text-ink"
            onClick={() => setEditing(item)}
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Remove ${item.name}`}
            className="rounded-lg p-1.5 text-muted hover:bg-fill hover:text-ink"
            onClick={() => save(items.filter(({ id }) => id !== item.id))}
          >
            <Trash2 className="size-3.5" />
          </button>
        </Row>
      ))}
      <Editor
        key={editing?.id ?? 'new'}
        snippet={editing}
        onSave={(next) => {
          const others = items.filter(({ id }) => id !== editing?.id);
          save(keepSnippet(editing ? others : items, next));
          setEditing(null);
        }}
        onCancel={() => setEditing(null)}
      />
    </Group>
  );
}

interface EditorProps {
  snippet: Snippet | null;
  onSave: (snippet: Pick<Snippet, 'name' | 'text'>) => void;
  onCancel: () => void;
}

function Editor({ snippet, onSave, onCancel }: EditorProps) {
  const [name, setName] = useState(snippet?.name ?? '');
  const [text, setText] = useState(snippet?.text ?? '');
  const isComplete = name.trim() !== '' && text.trim() !== '';

  return (
    <form
      className="space-y-2 px-4 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isComplete) return;
        onSave({ name: name.trim(), text });
        setName('');
        setText('');
      }}
    >
      <input
        aria-label="Name"
        placeholder="Name, such as address"
        maxLength={60}
        className={`${inputClass} w-full`}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <textarea
        aria-label="Text"
        placeholder="Text"
        rows={2}
        maxLength={MAX_LENGTH}
        className={`${inputClass} w-full resize-none`}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="flex items-center gap-2">
        <p className="flex-1 text-[11px] text-muted">
          Type the name in Spotlight to copy the text. Not for passwords: it is stored as plain
          text.
        </p>
        {snippet && (
          <button
            type="button"
            className="rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-fill"
            onClick={onCancel}
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={!isComplete}
          className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-on-accent disabled:opacity-40"
        >
          {snippet ? 'Save' : 'Add'}
        </button>
      </div>
    </form>
  );
}
