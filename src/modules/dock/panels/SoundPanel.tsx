import { Check, Volume1, Volume2, VolumeX } from 'lucide-react';
import { usePolled } from '@/hooks/usePolled';
import { useVolume } from '@/hooks/useVolume';
import { commands, run } from '@/ipc/commands';
import type { AppVolume } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { AppIcon } from '@/ui/AppIcon';
import { Slider } from '@/ui/Slider';
import { Caption, MoreRow, Orb, Separator, Title } from './parts';

const INTERVAL = 2000;

export function SoundPanel({ close }: { close: () => void }) {
  const { volume, label } = useVolume();
  const [mixer, refresh] = usePolled(commands.getMixer, INTERVAL);

  return (
    <div className="w-72 p-4">
      <Title
        side={
          <span className="text-[11px] font-semibold text-white/65 tabular-nums">
            {volume ? `${volume.level}%` : label}
          </span>
        }
      >
        Sound
      </Title>
      <MasterVolume className="mt-2" />
      {mixer && mixer.apps.length > 0 && (
        <>
          <Separator />
          <Caption>App Mixer</Caption>
          <ul className="flex max-h-44 flex-col gap-1.5 overflow-y-auto">
            {mixer.apps.map((app) => (
              <AppRow key={app.id} app={app} onChange={refresh} />
            ))}
          </ul>
        </>
      )}
      {mixer && mixer.outputs.length > 0 && (
        <>
          <Separator />
          <Caption>Output</Caption>
          <ul className="-mx-1.5">
            {mixer.outputs.map(({ id, name, device, active }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={active}
                  className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors hover:bg-white/10"
                  onClick={() => run(commands.selectOutput(id).then(refresh))}
                >
                  <span
                    className={cx(
                      'grid size-7 shrink-0 place-items-center rounded-full transition-colors',
                      active ? 'bg-accent' : 'bg-white/14',
                    )}
                  >
                    <Volume2 className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-xs font-semibold">{name}</span>
                    <span className="block truncate text-[11px] text-white/55">{device}</span>
                  </span>
                  {active && <Check className="mr-1 size-3.5 text-sky-300" />}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Separator />
      <MoreRow
        label="Sound Settings…"
        onClick={() => {
          run(commands.runAction('ms-settings:sound'));
          close();
        }}
      />
    </div>
  );
}

export function MasterVolume({ className }: { className?: string }) {
  const { volume, silent, label, toggle } = useVolume();
  const Icon = silent ? VolumeX : Volume1;
  return (
    <div className={cx('flex items-center gap-2', className)}>
      <Orb label={label} onClick={toggle} disabled={!volume}>
        <Icon className="size-3.5" />
      </Orb>
      <Slider
        label="Volume"
        value={volume?.level ?? 0}
        disabled={!volume}
        onChange={(level) => run(commands.setVolume({ level, muted: false }))}
      />
    </div>
  );
}

function AppRow({ app, onChange }: { app: AppVolume; onChange: () => Promise<void> }) {
  const Icon = app.muted || app.level === 0 ? VolumeX : Volume1;
  const set = (change: { level?: number; muted?: boolean }) =>
    run(commands.setAppVolume(app.id, change).then(onChange));
  return (
    <li className="glass-card p-2">
      <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold">
        <AppIcon id={app.id} className="size-4" />
        <span className="min-w-0 flex-1 truncate">{app.name}</span>
        <span className="text-[11px] text-white/65 tabular-nums">{app.level}%</span>
      </div>
      <div className="flex items-center gap-2">
        <Orb
          label={app.muted ? `Unmute ${app.name}` : `Mute ${app.name}`}
          className="size-5!"
          onClick={() => set({ muted: !app.muted })}
        >
          <Icon className="size-3" />
        </Orb>
        <Slider
          small
          label={`Volume of ${app.name}`}
          value={app.level}
          onChange={(level) => set({ level, muted: false })}
        />
      </div>
    </li>
  );
}
