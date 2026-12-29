import { CloudOff, MapPin } from 'lucide-react';
import { useWeather } from '@/hooks/useWeather';
import { commands, run } from '@/ipc/commands';
import { useSettings } from '@/settings/store';
import { WidgetMessage } from './WidgetMessage';

export function WeatherWidget() {
  const place = useSettings((settings) => settings.widgets.place);
  const { weather, failed } = useWeather(true);

  if (!place) {
    return (
      <button type="button" className="size-full" onClick={() => run(commands.openSettings())}>
        <WidgetMessage icon={MapPin}>Choose a city in settings</WidgetMessage>
      </button>
    );
  }
  if (!weather) {
    return failed ? <WidgetMessage icon={CloudOff}>Weather is unavailable</WidgetMessage> : null;
  }

  const { icon: Icon, temperature, high, low, description } = weather;
  return (
    <div className="flex h-full flex-col justify-between p-[8cqmin]">
      <div>
        <p className="truncate text-[max(11px,8.5cqmin)] font-medium">{place.name.split(',')[0]}</p>
        <p className="font-display text-[24cqmin] leading-tight font-semibold tabular-nums">
          {Math.round(temperature)}°
        </p>
      </div>
      <div className="text-[max(10px,7.5cqmin)]">
        <Icon className="mb-1 size-[15cqmin] text-accent" />
        <p className="truncate">{description}</p>
        <p className="text-muted tabular-nums">
          H {Math.round(high)}° · L {Math.round(low)}°
        </p>
      </div>
    </div>
  );
}
