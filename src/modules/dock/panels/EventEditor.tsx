import { useEffect, useRef, useState } from 'react';
import { focusEntry, useTextEntry } from '@/hooks/useTextEntry';
import type { AgendaEvent, Repeat } from '@/ipc/types';
import { dayOf, describeRepeat } from '@/lib/agenda';
import { cx } from '@/lib/cx';
import { updateSettings, useSettings } from '@/settings/store';
import { Switch } from '@/ui/Switch';
import { Caption, Pill } from './parts';

const REPEATS: { id: Repeat; name: string }[] = [
  { id: 'never', name: 'Never' },
  { id: 'weekly', name: 'Weekly' },
  { id: 'monthly', name: 'Monthly' },
  { id: 'yearly', name: 'Yearly' },
];
const DEFAULT_TIME = '09:00';
const FIELD = 'rounded-lg bg-black/25 px-2 text-[11px] ring-accent outline-none focus:ring-1';

interface Props {
  /** The event to change, or nothing for a new one. */
  event: AgendaEvent | null;
  /** `yyyy-mm-dd`, as selected in the calendar beside it. */
  date: string;
  close: () => void;
}

export function EventEditor({ event, date, close }: Props) {
  const events = useSettings((settings) => settings.agenda.events);
  const [title, setTitle] = useState(event?.title ?? '');
  const [time, setTime] = useState(event?.time ?? null);
  const [repeat, setRepeat] = useState<Repeat>(event?.repeat ?? 'never');
  const entry = useTextEntry();
  const name = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (name.current) focusEntry(name.current);
  }, []);

  const save = () => {
    if (!title.trim()) {
      if (name.current) focusEntry(name.current);
      return;
    }
    const next = {
      id: event?.id ?? crypto.randomUUID(),
      date,
      title: title.trim(),
      time: time || null,
      repeat,
    };
    updateSettings({
      agenda: {
        events: event ? events.map((old) => (old.id === event.id ? next : old)) : [...events, next],
      },
    });
    close();
  };
  const remove = () => {
    updateSettings({ agenda: { events: events.filter(({ id }) => id !== event?.id) } });
    close();
  };

  return (
    <form
      aria-label={event ? 'Edit event' : 'New event'}
      className="glass-card flex min-w-0 flex-col gap-2.5 p-2.5"
      onSubmit={(submit) => {
        submit.preventDefault();
        save();
      }}
    >
      <header className="flex min-h-6 items-center justify-between">
        <h3 className="text-xs font-bold">{event ? 'Edit event' : 'New event'}</h3>
        {event && (
          <Pill
            title={event.repeat === 'never' ? undefined : 'Removes every repeat'}
            onClick={remove}
          >
            Delete
          </Pill>
        )}
      </header>
      <input
        {...entry}
        ref={name}
        aria-label="Title"
        placeholder="Title"
        maxLength={200}
        className={cx(FIELD, 'py-1.5 placeholder:text-white/40')}
        value={title}
        onChange={(change) => setTitle(change.target.value)}
      />
      <div title="Pick another day in the calendar">
        <Caption>Day</Caption>
        <p className="text-[11px] font-semibold">
          {dayOf(date).toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </p>
      </div>
      <div className="flex h-6 items-center gap-2 text-[11px] font-semibold">
        <span className="flex-1">All day</span>
        {time !== null && (
          <input
            {...entry}
            type="time"
            aria-label="Time"
            // Its list would open in a window of its own, and close the panel.
            className={cx(FIELD, 'py-1 [&::-webkit-calendar-picker-indicator]:hidden')}
            value={time}
            onChange={(change) => setTime(change.target.value)}
          />
        )}
        <Switch
          label="All day"
          checked={time === null}
          onChange={(allDay) => setTime(allDay ? null : DEFAULT_TIME)}
        />
      </div>
      <div>
        <Caption>Repeat</Caption>
        <div className="grid grid-cols-2 gap-1">
          {REPEATS.map(({ id, name: label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={repeat === id}
              className={cx(
                'rounded-lg py-1 text-[11px] font-semibold transition-colors',
                repeat === id ? 'bg-accent' : 'bg-white/10 hover:bg-white/20',
              )}
              onClick={() => setRepeat(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[10px] text-white/60">{describeRepeat(date, repeat)}</p>
      </div>
      <footer className="mt-auto grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
        <button
          type="button"
          className="rounded-lg bg-white/14 py-1.5 transition-colors hover:bg-white/25"
          onClick={close}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="rounded-lg bg-accent/80 py-1.5 transition-colors hover:bg-accent"
        >
          Save
        </button>
      </footer>
    </form>
  );
}
