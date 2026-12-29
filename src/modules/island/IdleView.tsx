import {
  BatteryCharging,
  BatteryMedium,
  CloudOff,
  Cpu,
  Moon,
  Plug,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useClock } from '@/hooks/useClock';
import { useMetricsStore } from '@/hooks/useMetrics';
import { useNow } from '@/hooks/useNow';
import { useVolume } from '@/hooks/useVolume';
import { useWeather } from '@/hooks/useWeather';
import type { IdleItem, IdleLayout, IdleSlot } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { formatRate } from '@/lib/format';
import { isDaytime } from '@/lib/prayer';
import { useSettings } from '@/settings/store';

const ICON = 'size-3.5 shrink-0';

/** What the closed island shows while nothing is going on. */
export function IdleView({ layout, marked }: { layout: IdleLayout; marked?: IdleSlot }) {
  const slot = (name: IdleSlot, className: string) => (
    <span
      className={cx(
        'flex items-center gap-1.5 rounded-lg whitespace-nowrap',
        className,
        name === marked && 'bg-accent/25 outline outline-offset-3 outline-accent outline-dashed',
      )}
    >
      {ITEMS[layout[name]].view()}
    </span>
  );
  return (
    <div className="grid h-full grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 text-xs font-semibold tabular-nums">
      {slot('left', 'justify-self-start')}
      {slot('center', 'justify-self-center')}
      {slot('right', 'justify-self-end')}
    </div>
  );
}

interface ItemInfo {
  label: string;
  /** Room it needs, in pixels. */
  width: number;
  /** Needs the system's metrics. */
  metrics?: true;
  view: () => ReactNode;
}

export const ITEMS: Record<IdleItem, ItemInfo> = {
  none: { label: 'None', width: 0, view: () => null },
  sky: { label: 'Sun and moon', width: 16, view: () => <Sky /> },
  weather: { label: 'Weather', width: 16, view: () => <WeatherNow /> },
  temperature: {
    label: 'Weather + temp',
    width: 44,
    view: () => <WeatherNow temperature />,
  },
  clock: { label: 'Clock', width: 66, view: () => <Clock /> },
  date: { label: 'Date', width: 72, view: () => <Today /> },
  battery: { label: 'Battery', width: 50, metrics: true, view: () => <Battery /> },
  volume: { label: 'Volume', width: 50, view: () => <Volume /> },
  usage: { label: 'CPU / RAM', width: 72, metrics: true, view: () => <Usage /> },
  network: { label: 'Network speed', width: 74, metrics: true, view: () => <Network /> },
  camera: {
    label: 'Camera dot',
    width: 12,
    view: () => (
      <span className="size-2.5 rounded-full bg-radial-[at_35%_35%] from-[#3b6cff] to-[#0a1233] ring-1 ring-white/15" />
    ),
  },
  mark: {
    label: 'Klanz mark',
    width: 14,
    view: () => (
      <span className="grid size-3.5 grid-cols-2 gap-0.5">
        <span className="rounded-xs bg-white" />
        <span className="rounded-xs bg-white/60" />
        <span className="rounded-xs bg-white/60" />
        <span className="rounded-xs bg-accent" />
      </span>
    ),
  },
};

export const usesMetrics = (layout: IdleLayout) =>
  Object.values(layout).some((item) => ITEMS[item].metrics);

const EDGES = 32;
const GAPS = 24;
const EMPTY = 96;

/** The sides are equally wide, so that the centre stays in the centre. */
export function idleWidth({ left, center, right }: IdleLayout): number {
  const side = Math.max(ITEMS[left].width, ITEMS[right].width);
  return Math.max(EMPTY, side * 2 + ITEMS[center].width + EDGES + GAPS);
}

function Sky() {
  const now = useNow('minute');
  const place = useSettings((settings) => settings.widgets.place);
  return isDaytime(now, place) ? (
    <Sun className={cx(ICON, 'fill-amber-400 text-amber-400')} />
  ) : (
    <Moon className={cx(ICON, 'fill-indigo-200 text-indigo-200')} />
  );
}

function WeatherNow({ temperature = false }: { temperature?: boolean }) {
  const { weather } = useWeather(true);
  if (!weather) return <CloudOff className={cx(ICON, 'text-white/40')} />;
  return (
    <>
      <weather.icon className={cx(ICON, 'text-sky-300')} />
      {temperature && `${Math.round(weather.temperature)}°`}
    </>
  );
}

function Clock() {
  const { time, period } = useClock();
  return (
    <span className="text-[13px] font-bold">
      {time} {period}
    </span>
  );
}

function Today() {
  return useNow('minute').toLocaleDateString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function Battery() {
  const metrics = useMetricsStore((state) => state.latest);
  if (!metrics) return null;
  // Desktop computers have none.
  if (!metrics.battery) return <Plug className={cx(ICON, 'text-white/60')} />;
  const { percent, charging } = metrics.battery;
  const Icon = charging ? BatteryCharging : BatteryMedium;
  return (
    <>
      <Icon className={cx(ICON, percent <= 20 && !charging ? 'text-red-400' : 'text-green-400')} />
      {percent}%
    </>
  );
}

function Volume() {
  const { volume, silent } = useVolume();
  const Icon = silent ? VolumeX : Volume2;
  return (
    <>
      <Icon className={ICON} />
      {volume && !silent && `${volume.level}%`}
    </>
  );
}

function Usage() {
  const metrics = useMetricsStore((state) => state.latest);
  if (!metrics) return null;
  const memory = (metrics.memory.used / Math.max(1, metrics.memory.total)) * 100;
  return (
    <span className="flex items-center gap-1 text-[11px] text-white/75">
      <Cpu className="size-3" />
      {Math.round(metrics.cpu)} / {Math.round(memory)}%
    </span>
  );
}

function Network() {
  const metrics = useMetricsStore((state) => state.latest);
  if (!metrics) return null;
  const { down, up } = metrics.network;
  return (
    <span className="text-[11px] text-white/75">
      {down >= up ? '↓' : '↑'} {formatRate(Math.max(down, up))}
    </span>
  );
}
