import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useCalendar } from '@/hooks/useCalendar';
import { commands } from '@/ipc/commands';
import type { CalendarFeed, PrayerMethod } from '@/ipc/types';
import { METHODS } from '@/lib/prayer';
import { updateSettings, useSettings } from '@/settings/store';
import { Switch } from '@/ui/Switch';
import { Button, Group, inputClass, Row, SegmentedRow, ToggleRow } from '../controls';
import { PlaceInput } from '../controls/PlaceInput';

/** Public holiday calendars of Google. */
const HOLIDAYS: Record<string, string> = {
  'id.indonesian': 'Indonesia',
  'en.malaysia': 'Malaysia',
  'en.singapore': 'Singapore',
  'en.saudiarabian': 'Saudi Arabia',
  'en.usa': 'United States',
  'en.uk': 'United Kingdom',
  'en.australian': 'Australia',
  'en.japanese': 'Japan',
};

const holidayUrl = (country: string) =>
  `https://calendar.google.com/calendar/ical/${country}%23holiday%40group.v.calendar.google.com/public/basic.ics`;

export function CalendarPage() {
  const calendar = useSettings((settings) => settings.calendar);
  const set = (patch: Partial<typeof calendar>) => updateSettings({ calendar: patch });
  const { errors } = useCalendar();
  const { feeds } = calendar;
  const add = (name: string, url: string) =>
    set({ feeds: [...feeds, { id: crypto.randomUUID(), name, url, enabled: true }] });

  return (
    <>
      <Group title="Calendars">
        {feeds.map((feed) => (
          <FeedRow
            key={feed.id}
            feed={feed}
            error={errors[feed.id]}
            onToggle={(enabled) =>
              set({ feeds: feeds.map((other) => (other === feed ? { ...feed, enabled } : other)) })
            }
            onRemove={() => set({ feeds: feeds.filter((other) => other !== feed) })}
          />
        ))}
        <NewFeed onAdd={add} />
        <Row label="National holidays" hint="Downloaded from Google's public calendars.">
          <select
            aria-label="Country"
            className={inputClass}
            value=""
            onChange={(event) =>
              add(`Holidays: ${HOLIDAYS[event.target.value]}`, holidayUrl(event.target.value))
            }
          >
            <option value="" disabled>
              Add a country…
            </option>
            {Object.entries(HOLIDAYS)
              .filter(([id]) => !feeds.some(({ url }) => url === holidayUrl(id)))
              .map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </select>
        </Row>
      </Group>
      <Group title="Events">
        <ToggleRow
          label="Up next in the island"
          hint="Shows the next event below the days of the week."
          checked={calendar.upNext}
          onChange={(upNext) => set({ upNext })}
        />
        <SegmentedRow
          label="Remind me before events"
          hint="In minutes. Events that last all day are left out."
          value={String(calendar.reminder)}
          options={{ '0': 'Off', '5': '5', '10': '10', '15': '15', '30': '30' }}
          onChange={(reminder) => set({ reminder: Number(reminder) })}
        />
        <ToggleRow
          label="Hijri date"
          hint="Umm al-Qura calendar; local sightings may differ by a day."
          checked={calendar.hijri}
          onChange={(hijri) => set({ hijri })}
        />
      </Group>
      <PrayerTimes />
    </>
  );
}

function PrayerTimes() {
  const prayer = useSettings((settings) => settings.prayer);
  const place = useSettings((settings) => settings.widgets.place);
  const set = (patch: Partial<typeof prayer>) => updateSettings({ prayer: patch });
  return (
    <Group title="Prayer times">
      <Row label="City" hint="The same as for the weather. Times are computed on this computer.">
        <PlaceInput
          value={place}
          onChange={(next) => updateSettings({ widgets: { place: next } })}
        />
      </Row>
      <Row label="Method">
        <select
          aria-label="Method"
          className={inputClass}
          value={prayer.method}
          onChange={(event) => set({ method: event.target.value as PrayerMethod })}
        >
          {Object.entries(METHODS).map(([id, { label }]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </Row>
      <SegmentedRow
        label="Asr"
        value={prayer.hanafi ? 'hanafi' : 'standard'}
        options={{ standard: 'Standard', hanafi: 'Hanafi' }}
        onChange={(school) => set({ hanafi: school === 'hanafi' })}
      />
      <ToggleRow
        label="Prayer reminders"
        hint="In the island, when it is time. Needs a city."
        checked={prayer.reminders}
        onChange={(reminders) => set({ reminders })}
      />
    </Group>
  );
}

function FeedRow(props: {
  feed: CalendarFeed;
  error: string | undefined;
  onToggle: (enabled: boolean) => void;
  onRemove: () => void;
}) {
  const { name, url, enabled } = props.feed;
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold">{name}</p>
        <p className="truncate text-[11px] text-muted">
          {props.error ? <span className="text-[#ff453a]">{props.error}</span> : new URL(url).host}
        </p>
      </div>
      <Switch label={name} checked={enabled} onChange={props.onToggle} />
      <button
        type="button"
        aria-label={`Remove ${name}`}
        className="rounded-lg p-1.5 text-muted hover:bg-fill hover:text-ink"
        onClick={props.onRemove}
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}

/** Tries an address before it is added, so that only working ones are. */
function NewFeed({ onAdd }: { onAdd: (name: string, url: string) => void }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState<{ busy: boolean; error?: string }>({ busy: false });

  const submit = async () => {
    setStatus({ busy: true });
    try {
      const address = url.trim();
      await commands.fetchCalendar(address, true);
      onAdd(name.trim() || new URL(address).host, address);
      setName('');
      setUrl('');
      setStatus({ busy: false });
    } catch (error) {
      setStatus({ busy: false, error: String(error) });
    }
  };

  return (
    <form
      className="px-4 py-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex items-center gap-2">
        <input
          aria-label="Name"
          placeholder="Name"
          className={`${inputClass} w-32`}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <input
          aria-label="Calendar address"
          placeholder="https:// or webcal:// address of an .ics calendar"
          className={`${inputClass} min-w-0 flex-1`}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <Button disabled={status.busy || !url.trim()} onClick={() => void submit()}>
          {status.busy ? 'Checking…' : 'Add'}
        </Button>
      </div>
      {status.error && <p className="mt-1.5 text-[11px] text-[#ff453a]">{status.error}</p>}
    </form>
  );
}
