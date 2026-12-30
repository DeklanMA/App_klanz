import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNow } from '@/hooks/useNow';
import type { FocusTimer } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { formatDuration } from '@/lib/format';
import { updateSettings, useSettings } from '@/settings/store';
import { following, phaseLength, startPhase, timeLeft, togglePause } from '@/lib/focusTimer';

const WORK = [15, 25, 45, 60];
const REST = [5, 10, 15];
const RADIUS = 46;
const LENGTH = 2 * Math.PI * RADIUS;

/** Work and rest in turns, known as the Pomodoro technique. */
export function FocusPanel() {
  const focus = useSettings((settings) => settings.focus);
  const { timer } = focus;
  const now = useNow('second').getTime();
  const set = (next: FocusTimer | null) => updateSettings({ focus: { timer: next } });

  const phase = timer?.phase ?? 'work';
  const total = phaseLength(focus, phase);
  const left = timer ? timeLeft(timer, now) : total;
  const running = timer !== null && timer.endsAt !== null;

  return (
    <div className="flex h-full items-center gap-6 pl-2">
      <div className="relative size-30 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            strokeWidth="5"
            className="stroke-white/12"
          />
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - Math.min(1, left / total))}
            className={phase === 'work' ? 'stroke-accent' : 'stroke-green-400'}
          />
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <span className="text-2xl font-bold tabular-nums">{formatDuration(left)}</span>
          <span className="text-[11px] text-white/55">{phase === 'work' ? 'Focus' : 'Break'}</span>
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black"
            onClick={() =>
              set(timer ? togglePause(timer, Date.now()) : startPhase(focus, 'work', Date.now()))
            }
          >
            {running ? (
              <Pause className="size-3.5 fill-current" strokeWidth={0} />
            ) : (
              <Play className="size-3.5 fill-current" strokeWidth={0} />
            )}
            {running ? 'Pause' : timer ? 'Continue' : 'Start'}
          </button>
          {timer && (
            <>
              <RoundButton
                label="Skip"
                onClick={() => set(startPhase(focus, following(timer.phase), Date.now()))}
              >
                <SkipForward className="size-3.5" />
              </RoundButton>
              <RoundButton label="Stop" onClick={() => set(null)}>
                <RotateCcw className="size-3.5" />
              </RoundButton>
            </>
          )}
        </div>
        <Lengths
          label="Focus"
          choices={WORK}
          value={focus.workMinutes}
          onChange={(workMinutes) => updateSettings({ focus: { workMinutes } })}
        />
        <Lengths
          label="Break"
          choices={REST}
          value={focus.restMinutes}
          onChange={(restMinutes) => updateSettings({ focus: { restMinutes } })}
        />
      </div>
    </div>
  );
}

function RoundButton(props: { label: string; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      className="grid size-7 place-items-center rounded-full bg-white/10 hover:bg-white/20"
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

function Lengths(props: {
  label: string;
  choices: number[];
  value: number;
  onChange: (minutes: number) => void;
}) {
  return (
    <div className="flex items-center gap-1 text-[11px]">
      <span className="w-10 text-white/50">{props.label}</span>
      {props.choices.map((minutes) => (
        <button
          key={minutes}
          type="button"
          aria-pressed={minutes === props.value}
          aria-label={`${props.label} ${minutes} minutes`}
          className={cx(
            'rounded-full px-2 py-0.5 font-semibold tabular-nums',
            minutes === props.value ? 'bg-white/25' : 'text-white/55 hover:text-white',
          )}
          onClick={() => props.onChange(minutes)}
        >
          {minutes}
        </button>
      ))}
    </div>
  );
}
