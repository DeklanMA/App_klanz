import { useClock } from '@/hooks/useClock';
import { timeInWords } from '@/lib/timeInWords';
import { OnWallpaper } from './OnWallpaper';

const weekday = (now: Date) => now.toLocaleDateString([], { weekday: 'long' });
const date = (now: Date) =>
  now.toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = (now: Date) =>
  now.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
/** Hours and minutes, whatever stands between them. */
const digits = (time: string) => time.split(/\D+/);

export function ClockWidget() {
  const { now, time, period } = useClock();
  return (
    <OnWallpaper className="items-center text-center font-semibold whitespace-nowrap">
      <span className="text-[max(11px,min(4.6cqw,11cqh))] tracking-[0.18em] uppercase">
        {weekday(now)}
      </span>
      <time className="text-[min(30cqw,66cqh)] leading-[1.05] font-bold tabular-nums">
        {time}
        {period && <span className="ml-[0.15em] text-[0.3em]">{period}</span>}
      </time>
      <span className="text-[max(12px,min(4.6cqw,11cqh))] tracking-wide">{date(now)}</span>
    </OnWallpaper>
  );
}

/** Nothing but the time. */
export function ThinClock() {
  const { time } = useClock();
  return (
    <OnWallpaper className="items-center">
      <time className="text-[min(38cqw,88cqh)] leading-none font-extralight tracking-tight tabular-nums">
        {time}
      </time>
    </OnWallpaper>
  );
}

/** Hours above minutes, as on a phone. */
export function StackedClock() {
  const { now, time } = useClock();
  const [hour, minute] = digits(time);
  return (
    <OnWallpaper className="items-center">
      <time className="flex flex-col items-center text-[min(64cqw,43cqh)] leading-[0.86] font-black tracking-tighter tabular-nums">
        <span>{hour}</span>
        <span className="text-accent">{minute}</span>
      </time>
      <span className="mt-[3cqh] text-[max(10px,6cqh)] font-semibold">{shortDate(now)}</span>
    </OnWallpaper>
  );
}

export function WordClock() {
  const { now } = useClock();
  return (
    <OnWallpaper className="px-[4cqw]">
      <span className="text-[max(11px,min(5cqw,11cqh))] font-medium opacity-75">It’s about</span>
      <time className="text-[min(12cqw,28cqh)] leading-[1.05] font-bold">{timeInWords(now)}</time>
      <span className="mt-[3cqh] text-[max(11px,min(5cqw,11cqh))] font-medium opacity-75">
        {shortDate(now)}
      </span>
    </OnWallpaper>
  );
}

export function CardClock() {
  const { now, time, period } = useClock();
  return (
    <div className="flex h-full items-center gap-[5cqw] px-[6cqw]">
      <time className="flex-1 font-display text-[min(21cqw,58cqh)] leading-none font-semibold tracking-tight whitespace-nowrap tabular-nums">
        {time}
        {period && <span className="ml-[0.15em] text-[0.32em] text-muted">{period}</span>}
      </time>
      <div className="border-l border-line pl-[5cqw] text-[max(10px,min(4.6cqw,13cqh))]">
        <p className="font-semibold text-accent">{weekday(now)}</p>
        <p className="text-muted">
          {now.toLocaleDateString([], { day: 'numeric', month: 'long' })}
        </p>
      </div>
    </div>
  );
}

/** Two tiles with a fold, like the clocks of old stations. */
export function FlipClock() {
  const { time } = useClock();
  return (
    <div className="flex h-full items-center justify-center gap-[3cqw]">
      {digits(time).map((part, index) => (
        <span
          key={index}
          className="relative grid h-[min(92cqh,44cqw)] w-[min(46cqw,96cqh)] place-items-center overflow-hidden rounded-[12cqh] bg-linear-to-b from-[#3a3a3d] from-50% to-[#2a2a2c] to-50% font-display text-[min(33cqw,70cqh)] leading-none font-bold text-white tabular-nums shadow-lg"
        >
          {part}
          <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-black/60" />
        </span>
      ))}
    </div>
  );
}

const TICKS = Array.from({ length: 60 }, (_, index) => index);

function Hands({ now }: { now: Date }) {
  const minutes = now.getMinutes();
  const hours = (now.getHours() % 12) + minutes / 60;
  return (
    <>
      <line
        x1="50"
        y1="54"
        x2="50"
        y2="27"
        strokeWidth="4"
        strokeLinecap="round"
        className="stroke-current"
        transform={`rotate(${hours * 30} 50 50)`}
      />
      <line
        x1="50"
        y1="55"
        x2="50"
        y2="14"
        strokeWidth="2.4"
        strokeLinecap="round"
        className="stroke-accent"
        transform={`rotate(${minutes * 6} 50 50)`}
      />
      <circle cx="50" cy="50" r="3" className="fill-accent" />
    </>
  );
}

export function AnalogClock() {
  const { now, time } = useClock();
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={time} className="size-full p-[5cqmin]">
      {TICKS.map((tick) => (
        <line
          key={tick}
          x1="50"
          y1="3"
          x2="50"
          y2={tick % 5 === 0 ? 10 : 6}
          strokeWidth={tick % 5 === 0 ? 1.8 : 0.8}
          strokeLinecap="round"
          className={tick % 5 === 0 ? 'stroke-current' : 'stroke-muted'}
          transform={`rotate(${tick * 6} 50 50)`}
        />
      ))}
      <Hands now={now} />
    </svg>
  );
}

/** A dial drawn on the wallpaper. */
export function DialClock() {
  const { now, time } = useClock();
  return (
    <OnWallpaper>
      <svg viewBox="0 0 100 100" role="img" aria-label={time} className="size-full p-[3cqmin]">
        <circle
          cx="50"
          cy="50"
          r="47"
          strokeWidth="1.5"
          className="fill-current/10 stroke-current"
        />
        {[12, 3, 6, 9].map((hour, index) => (
          <text
            key={hour}
            x={50 + 37 * Math.sin((index * Math.PI) / 2)}
            y={50 - 37 * Math.cos((index * Math.PI) / 2)}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-current text-[11px] font-semibold"
          >
            {hour}
          </text>
        ))}
        <Hands now={now} />
      </svg>
    </OnWallpaper>
  );
}
