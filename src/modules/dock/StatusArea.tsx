import {
  ArrowDown,
  ArrowUp,
  BellOff,
  EthernetPort,
  ChevronUp,
  Monitor,
  Search,
  ToggleRight,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useEffect, useRef, type ReactNode, type WheelEvent } from 'react';
import { useClock } from '@/hooks/useClock';
import { refreshControls, useControlsStore } from '@/hooks/useControls';
import { useMetricsStore, useMetricsSubscription } from '@/hooks/useMetrics';
import { useVolume } from '@/hooks/useVolume';
import { commands, run } from '@/ipc/commands';
import { cx } from '@/lib/cx';
import { formatRate } from '@/lib/format';
import type { PanelId } from './panels/usePanel';

const BOX = 'flex h-9 shrink-0 items-center rounded-xl bg-white/7 ring-1 ring-inset ring-white/14';
const CONTROLS_INTERVAL = 20_000;
/** One notch of the wheel moves one desktop, however many events it sends. */
const SCROLL_PAUSE = 450;

interface Props {
  open: PanelId | undefined;
  onToggle: (panel: PanelId, center: number) => void;
}

/** What the right end of the Windows taskbar offers, in the dock's style. */
export function StatusArea({ open, onToggle }: Props) {
  useMetricsSubscription();
  useEffect(() => {
    void refreshControls();
    const timer = window.setInterval(() => void refreshControls(), CONTROLS_INTERVAL);
    return () => window.clearInterval(timer);
  }, []);
  const { silent, scroll } = useVolume();
  const shared = { open, onToggle };

  return (
    <div className="flex h-full shrink-0 items-center gap-2.5 text-white text-shadow-2xs">
      <div className={`${BOX} px-1`}>
        <PanelButton {...shared} panel="tray" label="Hidden icons">
          <ChevronUp
            className={cx(
              'size-3.5 transition-transform duration-200',
              open === 'tray' && 'rotate-180',
            )}
          />
        </PanelButton>
        <PanelButton {...shared} panel="wifi" label="Network">
          <NetworkIcon />
        </PanelButton>
        <PanelButton
          {...shared}
          panel="sound"
          label="Sound (scroll to change)"
          onWheel={(event) => scroll(event.deltaY)}
        >
          {silent ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
        </PanelButton>
        <button
          type="button"
          aria-label="Search"
          title="Search"
          className={BUTTON}
          onClick={() => run(commands.runAction('klanz:spotlight'))}
        >
          <Search className="size-3.5" />
        </button>
        <PanelButton {...shared} panel="control" label="Control Center">
          <ToggleRight className="size-3.5" />
        </PanelButton>
      </div>
      <PanelButton
        {...shared}
        panel="calendar"
        label="Calendar and notifications"
        className="h-10 rounded-xl px-2 text-right leading-tight whitespace-nowrap tabular-nums"
      >
        <Clock />
      </PanelButton>
      <PanelButton
        {...shared}
        panel="monitor"
        label="System Monitor"
        className={`${BOX} w-21 flex-col justify-center px-2 text-[10px] leading-[1.25] font-semibold`}
      >
        <Network />
      </PanelButton>
      <SpacesButton {...shared} />
      <button
        type="button"
        aria-label="Show desktop"
        title="Show Desktop"
        className="group grid h-10 w-3 place-items-center"
        onClick={() => run(commands.runAction('klanz:desktop'))}
      >
        <span className="h-5 w-0.75 rounded-full bg-white/45 transition-all group-hover:h-8 group-hover:bg-white" />
      </button>
    </div>
  );
}

const BUTTON =
  'grid h-7 w-6.5 place-items-center rounded-lg transition-colors duration-150 hover:bg-white/20';

function PanelButton(
  props: Props & {
    panel: PanelId;
    label: string;
    className?: string;
    children: ReactNode;
    onWheel?: (event: WheelEvent) => void;
    onContextMenu?: () => void;
  },
) {
  const active = props.open === props.panel;
  return (
    <button
      type="button"
      aria-label={props.label}
      aria-expanded={active}
      title={props.label}
      className={cx(
        props.className ?? BUTTON,
        'transition-colors duration-150 hover:bg-white/20',
        active && 'bg-white/25!',
      )}
      onClick={(event) => {
        const { x, width } = event.currentTarget.getBoundingClientRect();
        props.onToggle(props.panel, x + width / 2);
      }}
      onWheel={props.onWheel}
      onContextMenu={
        props.onContextMenu &&
        ((event) => {
          event.preventDefault();
          event.stopPropagation();
          props.onContextMenu?.();
        })
      }
    >
      {props.children}
    </button>
  );
}

function NetworkIcon() {
  const controls = useControlsStore((state) => state.controls);
  if (controls && !controls.network) return <WifiOff className="size-3.5" />;
  if (controls && controls.wifi === null) return <EthernetPort className="size-3.5" />;
  return <Wifi className="size-3.5" />;
}

function SpacesButton(props: Props) {
  const last = useRef(0);
  const scroll = async (direction: number) => {
    if (Date.now() - last.current < SCROLL_PAUSE) return;
    last.current = Date.now();
    const spaces = await commands.getSpaces();
    const next = spaces.findIndex(({ active }) => active) + direction;
    if (next >= 0 && next < spaces.length) await commands.switchSpace(next);
  };
  return (
    <PanelButton
      {...props}
      panel="spaces"
      label="Virtual desktops"
      className={`${BOX} px-2.5`}
      onWheel={(event) => event.deltaY !== 0 && run(scroll(Math.sign(event.deltaY)))}
      onContextMenu={() => run(commands.runAction('klanz:desktop'))}
    >
      <Monitor className="size-3.5" />
    </PanelButton>
  );
}

function Clock() {
  const { now, time, period } = useClock();
  const quiet = useControlsStore((state) => state.controls?.doNotDisturb);
  return (
    <>
      <span className="flex items-center justify-end gap-1.5 text-xs font-bold">
        {quiet && <BellOff className="size-2.5 text-[#ff8078]" />}
        {time} {period}
      </span>
      <span className="block text-[10px] text-white/75">{now.toLocaleDateString()}</span>
    </>
  );
}

function Network() {
  const network = useMetricsStore((state) => state.latest?.network);
  return (
    <>
      <Rate icon={<ArrowDown className="size-2.5 text-emerald-300" />} value={network?.down} />
      <Rate icon={<ArrowUp className="size-2.5 text-sky-300" />} value={network?.up} />
    </>
  );
}

function Rate({ icon, value = 0 }: { icon: ReactNode; value?: number }) {
  return (
    <span className="flex w-full items-center justify-between whitespace-nowrap tabular-nums">
      {icon}
      {formatRate(value)}
    </span>
  );
}
