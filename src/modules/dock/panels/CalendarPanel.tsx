import { useNow } from '@/hooks/useNow';
import { commands, run } from '@/ipc/commands';
import { AgendaMonth } from './AgendaMonth';
import { NotificationList } from './NotificationList';
import { Pill, Title } from './parts';

export function CalendarPanel({ close }: { close: () => void }) {
  const now = useNow('minute');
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
      <div className="mt-2.5 grid h-[310px] grid-cols-[224px_1fr] gap-2.5">
        <AgendaMonth today={now} />
        <NotificationList now={now.getTime()} />
      </div>
    </div>
  );
}
