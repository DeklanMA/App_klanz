import {
  Bluetooth,
  ChevronRight,
  EthernetPort,
  Moon,
  Pencil,
  Play,
  Pause,
  Radio,
  Settings,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sun,
  Wifi,
  Zap,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { setControl, useControlsStore } from '@/hooks/useControls';
import { useFeed } from '@/hooks/useFeed';
import { useMetricsStore } from '@/hooks/useMetrics';
import { usePolled } from '@/hooks/usePolled';
import { useVolume } from '@/hooks/useVolume';
import { assets } from '@/ipc/assets';
import { commands, run } from '@/ipc/commands';
import { on } from '@/ipc/events';
import type { Media } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { updateSettings, useSettings } from '@/settings/store';
import { Slider } from '@/ui/Slider';
import { Orb, Pill } from './parts';
import { MasterVolume } from './SoundPanel';
import type { PanelId } from './usePanel';

const BRIGHTNESS_INTERVAL = 10_000;
const onMedia = (handler: (media: Media | null) => void) => on('media:changed', handler);

interface Props {
  close: () => void;
  show: (panel: PanelId) => void;
}

export function ControlCenter({ close, show }: Props) {
  const controls = useControlsStore((state) => state.controls);
  const hidden = useSettings((settings) => settings.dock.hiddenControls);
  const [editing, setEditing] = useState(false);

  const open = (target: string) => {
    run(commands.runAction(target));
    close();
  };
  const section = (id: string, children: ReactNode, className?: string) => (
    <Section
      key={id}
      className={className}
      hidden={hidden.includes(id)}
      editing={editing}
      onToggle={() =>
        updateSettings({
          dock: {
            hiddenControls: hidden.includes(id)
              ? hidden.filter((other) => other !== id)
              : [...hidden, id],
          },
        })
      }
    >
      {children}
    </Section>
  );

  return (
    <div className="grid w-80 grid-cols-2 gap-2 p-3">
      <div className="glass-card flex flex-col justify-between gap-1 p-2">
        <NetworkTile onMore={() => show('wifi')} />
        <Tile
          label="Bluetooth"
          state={stateName(controls?.bluetooth)}
          onMore={() => open('ms-settings:bluetooth')}
          orb={
            <Orb
              label="Bluetooth"
              on={controls?.bluetooth ?? false}
              disabled={typeof controls?.bluetooth !== 'boolean'}
              onClick={() => void setControl('bluetooth', !controls?.bluetooth)}
            >
              <Bluetooth className="size-3.5" />
            </Orb>
          }
        />
        <PowerTile onMore={() => open('ms-settings:powersleep')} />
      </div>
      <div className="flex flex-col gap-2">
        {section('media', <NowPlaying />)}
        <div className="grid flex-1 grid-cols-2 gap-2">
          <Shortcut label="Dock Prefs" onClick={() => open('klanz:settings')}>
            <Settings className="size-3.5" />
          </Shortcut>
          <Shortcut
            label="Win Quick"
            onClick={() => open('ms-actioncenter:controlcenter/&showFooter=true')}
          >
            <SlidersHorizontal className="size-3.5" />
          </Shortcut>
        </div>
      </div>
      {section(
        'focus',
        <Toggle
          name="doNotDisturb"
          label="Focus / DND"
          color="bg-[#7d7aff]"
          active="bg-[#5e5ce6]/45!"
          icon={<Moon className="size-3.5 fill-current" />}
        />,
      )}
      {section(
        'nightLight',
        <Toggle
          name="nightLight"
          label="Night Light"
          color="bg-[#ff9f0a]"
          active="bg-[#ff9f0a]/25!"
          icon={<Sun className="size-3.5" />}
        />,
      )}
      {section(
        'hotspot',
        <Toggle
          name="hotspot"
          label="Hotspot"
          color="bg-[#30d158]"
          active="bg-[#30d158]/20!"
          icon={<Radio className="size-3.5" />}
        />,
        'col-span-2',
      )}
      {section('brightness', <BrightnessCard />, 'col-span-2')}
      {section('sound', <SoundCard onMore={() => show('sound')} />, 'col-span-2')}
      <footer className="col-span-2 flex justify-end">
        <Pill onClick={() => setEditing(!editing)}>
          <span className="flex items-center gap-1.5">
            <Pencil className="size-3" />
            {editing ? 'Done' : 'Edit Controls'}
          </span>
        </Pill>
      </footer>
    </div>
  );
}

const stateName = (state: boolean | null | undefined) =>
  typeof state !== 'boolean' ? 'Unavailable' : state ? 'On' : 'Off';

/** Something the user can remove. While editing, removed ones stay visible. */
function Section(props: {
  children: ReactNode;
  className?: string;
  hidden: boolean;
  editing: boolean;
  onToggle: () => void;
}) {
  if (props.hidden && !props.editing) return null;
  return (
    <div className={cx('relative', props.className)}>
      <div
        className={cx(
          'h-full transition-opacity',
          props.editing && 'pointer-events-none',
          props.hidden && 'opacity-35',
        )}
      >
        {props.children}
      </div>
      {props.editing && (
        <button
          type="button"
          aria-label={props.hidden ? 'Add' : 'Remove'}
          className={cx(
            'absolute top-1 right-1 grid size-4.5 place-items-center rounded-full text-sm leading-none font-bold',
            props.hidden ? 'bg-[#30d158]' : 'bg-[#ff453a]',
          )}
          onClick={props.onToggle}
        >
          {props.hidden ? '+' : '−'}
        </button>
      )}
    </div>
  );
}

function Tile(props: { label: string; state: string; orb: ReactNode; onMore: () => void }) {
  return (
    <div className="flex items-center gap-2">
      {props.orb}
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center rounded-lg py-1 text-left leading-tight transition-colors hover:bg-white/8"
        onClick={props.onMore}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-bold">{props.label}</span>
          <span className="block truncate text-[11px] text-white/65">{props.state}</span>
        </span>
        <ChevronRight className="size-3.5 shrink-0 text-white/45" />
      </button>
    </div>
  );
}

function NetworkTile({ onMore }: { onMore: () => void }) {
  const controls = useControlsStore((state) => state.controls);
  const wifi = controls?.wifi;
  const network = controls?.network;
  // Without Wi-Fi hardware the connection can only be a cable.
  const wired = typeof wifi !== 'boolean' && !!network;
  return (
    <Tile
      label={wired ? 'Ethernet' : 'Wi-Fi'}
      state={wired ? 'Connected' : wifi && network ? network : stateName(wifi)}
      onMore={onMore}
      orb={
        <Orb
          label="Wi-Fi"
          on={wired || (wifi ?? false)}
          disabled={typeof wifi !== 'boolean'}
          onClick={() => void setControl('wifi', !wifi)}
        >
          {wired ? <EthernetPort className="size-3.5" /> : <Wifi className="size-3.5" />}
        </Orb>
      }
    />
  );
}

function PowerTile({ onMore }: { onMore: () => void }) {
  const battery = useMetricsStore((state) => state.latest?.battery);
  return (
    <Tile
      label="Power"
      state={battery ? `${battery.percent}%${battery.charging ? ' · Charging' : ''}` : 'AC Power'}
      onMore={onMore}
      orb={
        <Orb label="Power settings" on color="bg-[#30d158]" onClick={onMore}>
          <Zap className="size-3.5 fill-current" />
        </Orb>
      }
    />
  );
}

function NowPlaying() {
  const media = useFeed(commands.getMedia, onMedia, null);
  const button = 'grid size-7 place-items-center rounded-lg transition-colors hover:bg-white/15';
  return (
    <div className="glass-card p-2">
      <div className="flex items-center gap-2">
        {media && media.artwork !== null ? (
          <img
            src={assets.artwork(media.artwork)}
            alt=""
            className="size-8.5 rounded-lg object-cover"
          />
        ) : (
          <span className="size-8.5 rounded-lg bg-white/14" />
        )}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-xs font-bold">{media?.title ?? 'Not playing'}</span>
          <span className="block truncate text-[11px] text-white/65">{media?.artist}</span>
        </span>
      </div>
      <div className="mt-1.5 flex justify-center gap-3">
        <button
          type="button"
          aria-label="Previous"
          className={button}
          onClick={() => run(commands.controlMedia('previous'))}
        >
          <SkipBack className="size-3 fill-current" />
        </button>
        <button
          type="button"
          aria-label={media?.playing ? 'Pause' : 'Play'}
          className={cx(button, 'bg-white/14')}
          onClick={() => run(commands.controlMedia('toggle'))}
        >
          {media?.playing ? (
            <Pause className="size-3.5 fill-current" strokeWidth={0} />
          ) : (
            <Play className="size-3.5 fill-current" strokeWidth={0} />
          )}
        </button>
        <button
          type="button"
          aria-label="Next"
          className={button}
          onClick={() => run(commands.controlMedia('next'))}
        >
          <SkipForward className="size-3 fill-current" />
        </button>
      </div>
    </div>
  );
}

function Shortcut(props: { label: string; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      className="glass-card grid place-content-center justify-items-center gap-1 px-2 py-1.5 text-[11px] leading-tight font-bold transition-colors hover:bg-white/15!"
      onClick={props.onClick}
    >
      {props.children}
      <span className="max-w-10">{props.label}</span>
    </button>
  );
}

function Toggle(props: {
  name: 'doNotDisturb' | 'nightLight' | 'hotspot';
  label: string;
  icon: ReactNode;
  color: string;
  active: string;
}) {
  const state = useControlsStore(({ controls }) => controls?.[props.name]);
  const available = typeof state === 'boolean';
  return (
    <button
      type="button"
      aria-pressed={state ?? false}
      disabled={!available}
      className={cx(
        'glass-card flex w-full items-center gap-2 p-2 text-left leading-tight transition-colors duration-200',
        state ? props.active : 'enabled:hover:bg-white/14!',
        !available && 'opacity-45',
      )}
      onClick={() => void setControl(props.name, !state)}
    >
      <span
        className={cx(
          'grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-200',
          state ? props.color : 'bg-white/14',
        )}
      >
        {props.icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-bold">{props.label}</span>
        <span className="block text-[11px] text-white/65">{stateName(state)}</span>
      </span>
    </button>
  );
}

function BrightnessCard() {
  const [brightness] = usePolled(commands.getBrightness, BRIGHTNESS_INTERVAL);
  const [chosen, setChosen] = useState<number | null>(null);
  if (!brightness) return null;
  const level = chosen ?? brightness.level;
  return (
    <div className="glass-card p-2.5">
      <CardHeader label={brightness.display}>{level}%</CardHeader>
      <div className="flex items-center gap-2">
        <Orb
          label="Display settings"
          onClick={() => run(commands.runAction('ms-settings:display'))}
        >
          <Sun className="size-3.5" />
        </Orb>
        <Slider
          label="Brightness"
          value={level}
          onChange={(value) => {
            setChosen(value);
            run(commands.setBrightness(value));
          }}
        />
      </div>
    </div>
  );
}

function SoundCard({ onMore }: { onMore: () => void }) {
  const { volume, label } = useVolume();
  return (
    <div className="glass-card p-2.5">
      <CardHeader label="Sound">
        <button type="button" className="flex items-center gap-1 hover:text-white" onClick={onMore}>
          {volume ? `${volume.level}%` : label}
          <ChevronRight className="size-3" />
        </button>
      </CardHeader>
      <MasterVolume />
    </div>
  );
}

function CardHeader({ label, children }: { label: string; children: ReactNode }) {
  return (
    <header className="mb-2 flex items-center justify-between text-[11px] font-semibold text-white/65 tabular-nums">
      <h3 className="text-xs font-bold text-white">{label}</h3>
      {children}
    </header>
  );
}
