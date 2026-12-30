import { useState } from 'react';
import { useNow } from '@/hooks/useNow';
import { commands, run } from '@/ipc/commands';
import type { AgendaEvent } from '@/ipc/types';
import { dayOf } from '@/lib/agenda';
import { dateKey } from '@/lib/calendar';
import { AgendaMonth } from './AgendaMonth';
import { EventEditor } from './EventEditor';
import { NotificationList } from './NotificationList';
import { Pill, Title } from './parts';

export function CalendarPanel({ close }: { close: () => void }) {
  const now = useNow('minute');
  const [selected, setSelected] = useState(now);
  /** The event in the editor, `null` for a new one. */
  const [editing, setEditing] = useState<AgendaEvent | null>();
  return (
    <div className="w-[470px] p-3">
      <Title
        side={
          <Pill
            title="Open the Windows notification centre"
            onClick={() => {
              close();
              run(commands.runAction('ms-actioncenter:'));
            }}
          >
            Win + N
          </Pill>
        }
      >
        {now.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })}
      </Title>
      <div className="mt-2.5 grid h-[336px] grid-cols-[224px_1fr] grid-rows-[minmax(0,1fr)] gap-2.5">
        <AgendaMonth
          today={now}
          selected={selected}
          onSelect={setSelected}
          onAdd={() => setEditing(null)}
          onEdit={(event) => {
            // A repeat was clicked, but the series is what changes.
            setSelected(dayOf(event.date));
            setEditing(event);
          }}
        />
        {editing === undefined ? (
          <NotificationList now={now.getTime()} />
        ) : (
          <EventEditor
            key={editing?.id ?? 'new'}
            event={editing}
            date={dateKey(selected)}
            close={() => setEditing(undefined)}
          />
        )}
      </div>
    </div>
  );
}
