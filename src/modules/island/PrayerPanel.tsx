import { MapPin } from 'lucide-react';
import { useNow } from '@/hooks/useNow';
import { commands, run } from '@/ipc/commands';
import { cx } from '@/lib/cx';
import { clockParts } from '@/lib/format';
import { hijriDate, nextPrayer, prayerTimes } from '@/lib/prayer';
import { useSettings } from '@/settings/store';
import { EmptyState, PanelButton } from './EmptyState';

export function PrayerPanel() {
  const now = useNow('minute');
  const place = useSettings((settings) => settings.widgets.place);
  const { method, hanafi } = useSettings((settings) => settings.prayer);
  const clock24h = useSettings((settings) => settings.appearance.clock24h);

  if (!place) {
    return (
      <EmptyState icon={MapPin}>
        Choose your city under Calendar & Prayer
        <PanelButton onClick={() => run(commands.openSettings())}>Open settings</PanelButton>
      </EmptyState>
    );
  }
  const next = nextPrayer(now, place, method, hanafi);
  const minutes = next ? Math.ceil((next.at - now.getTime()) / 60_000) : 0;
  return (
    <div className="flex h-full flex-col justify-between">
      <div>
        <p className="text-lg font-bold">
          {next?.name}{' '}
          <span className="text-sm font-medium text-white/60">
            in {minutes >= 60 && `${Math.floor(minutes / 60)} h `}
            {minutes % 60} min
          </span>
        </p>
        <p className="truncate text-[11px] text-white/50">
          {hijriDate(now)} · {place.name}
        </p>
      </div>
      <ol className="grid grid-cols-6 gap-1 text-center">
        {prayerTimes(now, place, method, hanafi).map(({ name, at }) => (
          <li
            key={name}
            className={cx(
              'rounded-xl py-2.5',
              at === next?.at ? 'bg-accent text-on-accent' : 'bg-white/6',
            )}
          >
            <span className="block text-[10px] opacity-70">{name}</span>
            <span className="text-[13px] font-bold tabular-nums">
              {clockParts(new Date(at), clock24h).time}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
