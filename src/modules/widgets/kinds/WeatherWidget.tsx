import type { ReactNode } from 'react';
import { CloudOff, MapPin } from 'lucide-react';
import { useWeather } from '@/hooks/useWeather';
import { commands, run } from '@/ipc/commands';
import type { Weather } from '@/lib/weather';
import { useSettings } from '@/settings/store';
import { OnWallpaper } from './OnWallpaper';
import { WidgetMessage } from './WidgetMessage';

interface Forecast extends Weather {
  city: string;
}

/** Shows the weather, or why there is none. */
function WithWeather({ children }: { children: (forecast: Forecast) => ReactNode }) {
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

  return children({ ...weather, city: place.name.split(',')[0] ?? '' });
}

export function WeatherWidget() {
  return (
    <WithWeather>
      {({ city, icon: Icon, temperature, high, low, description }) => (
        <div className="flex h-full flex-col justify-between p-[8cqmin]">
          <div>
            <p className="truncate text-[max(11px,8.5cqmin)] font-medium">{city}</p>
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
      )}
    </WithWeather>
  );
}

export function WeatherRow() {
  return (
    <WithWeather>
      {({ city, icon: Icon, temperature, high, low, description }) => (
        <div className="flex h-full items-center gap-[4cqw] px-[6cqw]">
          <Icon className="size-[min(18cqw,52cqh)] shrink-0 text-accent" />
          <div className="min-w-0 flex-1 text-[max(10px,min(4.4cqw,14cqh))]">
            <p className="truncate font-semibold">{city}</p>
            <p className="truncate text-muted">{description}</p>
            <p className="text-muted tabular-nums">
              H {Math.round(high)}° · L {Math.round(low)}°
            </p>
          </div>
          <p className="font-display text-[min(17cqw,50cqh)] font-semibold tabular-nums">
            {Math.round(temperature)}°
          </p>
        </div>
      )}
    </WithWeather>
  );
}

export function PlainWeather() {
  return (
    <WithWeather>
      {({ city, icon: Icon, temperature, description }) => (
        <OnWallpaper className="items-center text-center">
          <p className="flex items-center gap-[4cqmin] text-[42cqmin] leading-none font-light tabular-nums">
            <Icon className="size-[30cqmin]" strokeWidth={1.5} />
            {Math.round(temperature)}°
          </p>
          <p className="mt-[5cqmin] max-w-full truncate text-[max(11px,9cqmin)] font-medium">
            {city} · {description}
          </p>
        </OnWallpaper>
      )}
    </WithWeather>
  );
}
