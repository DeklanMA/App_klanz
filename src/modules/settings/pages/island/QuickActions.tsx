import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { QuickAction } from '@/ipc/types';
import { ActionIcon, actionIcons } from '@/modules/island/actionIcons';
import { updateSettings, useSettings } from '@/settings/store';
import { Button, Group, inputClass, Row } from '../../controls';

/** Matches the backend's validation. */
const MAX_ACTIONS = 10;

export function QuickActions() {
  const actions = useSettings((settings) => settings.island.quickActions);
  const set = (quickActions: QuickAction[] | null) => updateSettings({ island: { quickActions } });
  return (
    <Group title="Quick actions">
      {actions.map((action) => (
        <ActionRow
          key={action.id}
          action={action}
          onRemove={() => set(actions.filter(({ id }) => id !== action.id))}
        />
      ))}
      {actions.length < MAX_ACTIONS && <NewAction onAdd={(action) => set([...actions, action])} />}
      <Row label="Default actions">
        <Button onClick={() => set(null)}>Restore</Button>
      </Row>
    </Group>
  );
}

function ActionRow({ action, onRemove }: { action: QuickAction; onRemove: () => void }) {
  return (
    <div className="flex min-h-13 items-center gap-3 px-4">
      <ActionIcon name={action.icon} className="size-4" />
      <span>{action.label}</span>
      <span className="min-w-0 flex-1 truncate text-xs text-muted">{action.target}</span>
      <button
        type="button"
        aria-label={`Remove ${action.label}`}
        className="rounded-lg p-1.5 text-muted hover:bg-fill hover:text-ink"
        onClick={onRemove}
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

function NewAction({ onAdd }: { onAdd: (action: QuickAction) => void }) {
  const [label, setLabel] = useState('');
  const [target, setTarget] = useState('');
  const [icon, setIcon] = useState('star');
  const complete = label.trim() !== '' && target.trim() !== '';

  const add = () => {
    if (!complete) return;
    onAdd({ id: crypto.randomUUID(), label: label.trim(), icon, target: target.trim() });
    setLabel('');
    setTarget('');
  };

  return (
    <form
      className="flex items-center gap-2 px-4 py-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        add();
      }}
    >
      <select
        aria-label="Icon"
        className={inputClass}
        value={icon}
        onChange={(event) => setIcon(event.target.value)}
      >
        {Object.keys(actionIcons).map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
      <input
        aria-label="Name"
        placeholder="Name"
        className={`${inputClass} w-28`}
        value={label}
        onChange={(event) => setLabel(event.target.value)}
      />
      <input
        aria-label="Target"
        placeholder="App, folder or link to open"
        className={`${inputClass} min-w-0 flex-1`}
        value={target}
        onChange={(event) => setTarget(event.target.value)}
      />
      <button
        type="submit"
        aria-label="Add action"
        disabled={!complete}
        className="rounded-lg bg-accent p-2 text-on-accent disabled:opacity-40"
      >
        <Plus className="size-4" />
      </button>
    </form>
  );
}
