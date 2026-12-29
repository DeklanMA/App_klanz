import { Check, Lock, RotateCw, Wifi, WifiHigh, WifiLow } from 'lucide-react';
import { useEffect, useState } from 'react';
import { setControl, useControlsStore } from '@/hooks/useControls';
import { usePolled } from '@/hooks/usePolled';
import { useTextEntry } from '@/hooks/useTextEntry';
import { commands, run } from '@/ipc/commands';
import type { WifiNetwork } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { Switch } from '@/ui/Switch';
import { MoreRow, Orb, Separator, Title } from './parts';

const INTERVAL = 4000;
const load = () => commands.getWifi(false);

export function WifiPanel({ close }: { close: () => void }) {
  const [wifi, refresh] = usePolled(load, INTERVAL);
  const [spinning, setSpinning] = useState(false);
  const on = useControlsStore((state) => state.controls?.wifi);

  const scan = () => {
    setSpinning(true);
    run(commands.getWifi(true).then(refresh));
  };
  useEffect(() => run(commands.getWifi(true)), []);

  return (
    <div className="w-72 p-4">
      <Title
        side={
          <span className="flex items-center gap-2">
            <Orb label="Look for networks" onClick={scan}>
              <RotateCw
                className={cx('size-3.5', spinning && 'animate-[spin_0.8s_ease-in-out]')}
                onAnimationEnd={() => setSpinning(false)}
              />
            </Orb>
            <Switch
              label="Wi-Fi"
              checked={on ?? false}
              disabled={typeof on !== 'boolean'}
              onChange={(next) => void setControl('wifi', next)}
            />
          </span>
        }
      >
        Wi-Fi
      </Title>
      <Separator />
      {wifi?.status === 'ready' && on !== false && wifi.networks.length > 0 ? (
        <ul className="-mx-1.5 max-h-64 overflow-y-auto">
          {wifi.networks.map((network) => (
            <NetworkRow key={network.name} network={network} onChange={refresh} />
          ))}
        </ul>
      ) : (
        <p className="py-1 text-center text-xs text-white/65">
          {wifi?.status === 'noAdapter' && 'No Wi-Fi adapter detected'}
          {wifi?.status === 'ready' && (on === false ? 'Wi-Fi is off' : 'Looking for networks…')}
          {wifi?.status === 'locationDenied' && (
            <button
              type="button"
              className="underline underline-offset-2"
              onClick={() => run(commands.runAction('ms-settings:privacy-location'))}
            >
              Windows needs location access to list networks
            </button>
          )}
        </p>
      )}
      <Separator />
      <MoreRow
        label="Wi-Fi Settings…"
        onClick={() => {
          run(commands.runAction('ms-settings:network-wifi'));
          close();
        }}
      />
    </div>
  );
}

function NetworkRow({
  network,
  onChange,
}: {
  network: WifiNetwork;
  onChange: () => Promise<void>;
}) {
  const { name, signal, secured, connected, saved } = network;
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const Icon = signal > 66 ? Wifi : signal > 33 ? WifiHigh : WifiLow;

  const connect = (password?: string) => {
    setMessage('Connecting…');
    commands.connectWifi(name, password).then(
      () => {
        setAsking(false);
        setMessage(null);
        void onChange();
      },
      (error: unknown) => setMessage(String(error)),
    );
  };
  const select = () => {
    if (connected) run(commands.disconnectWifi().then(onChange));
    else if (saved || !secured) connect();
    else setAsking(!asking);
  };

  return (
    <li>
      <button
        type="button"
        title={connected ? 'Disconnect' : 'Connect'}
        className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left text-xs transition-colors hover:bg-white/10"
        onClick={select}
      >
        <span
          className={cx(
            'grid size-6 shrink-0 place-items-center rounded-full',
            connected ? 'bg-accent' : 'bg-white/14',
          )}
        >
          <Icon className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
        {secured && <Lock className="size-3 text-white/50" />}
        {connected && <Check className="size-3.5 text-sky-300" />}
      </button>
      {asking && <Password name={name} onSubmit={connect} />}
      {message && <p className="px-1.5 pb-1.5 text-[11px] text-white/60">{message}</p>}
    </li>
  );
}

function Password({ name, onSubmit }: { name: string; onSubmit: (password: string) => void }) {
  const [password, setPassword] = useState('');
  const entry = useTextEntry();
  return (
    <form
      className="flex gap-1.5 px-1.5 pb-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (password.length >= 8) onSubmit(password);
      }}
    >
      <input
        {...entry}
        type="password"
        aria-label={`Password for ${name}`}
        placeholder="Password"
        className="min-w-0 flex-1 rounded-lg bg-black/30 px-2.5 py-1.5 text-xs outline-none placeholder:text-white/40"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <button
        type="submit"
        disabled={password.length < 8}
        className="rounded-lg bg-accent px-2.5 text-xs font-semibold disabled:opacity-40"
      >
        Join
      </button>
    </form>
  );
}
