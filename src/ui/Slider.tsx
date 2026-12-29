import { useEffect, useRef, useState } from 'react';

/** Devices such as monitors need a moment per change. */
const SEND_INTERVAL = 80;

interface Props {
  label: string;
  /** 0 to 100. */
  value: number;
  small?: boolean;
  disabled?: boolean;
  onChange: (value: number) => void;
}

/** A thick slider whose filled part ends in a round knob. */
export function Slider({ label, value, small = false, disabled, onChange }: Props) {
  const [dragged, setDragged] = useState<number | null>(null);
  const send = useThrottled(onChange);
  const size = small ? 16 : 22;
  const shown = dragged ?? value;

  return (
    <div className="relative min-w-0 flex-1 overflow-hidden rounded-full" style={{ height: size }}>
      <div className="absolute inset-0 rounded-full bg-black/35 shadow-[inset_0_1px_3px_rgb(0_0_0/0.4)]" />
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-white/80"
        style={{ width: `calc(${size}px + (100% - ${size}px) * ${shown / 100})` }}
      >
        <span
          className="absolute inset-y-0 right-0 rounded-full bg-white shadow-[0_0_4px_rgb(0_0_0/0.45)]"
          style={{ width: size }}
        />
      </div>
      <input
        type="range"
        aria-label={label}
        min={0}
        max={100}
        value={shown}
        disabled={disabled}
        className="absolute inset-0 size-full opacity-0"
        onChange={(event) => {
          setDragged(event.target.valueAsNumber);
          send(event.target.valueAsNumber);
        }}
        onPointerUp={() => setDragged(null)}
        onBlur={() => setDragged(null)}
      />
    </div>
  );
}

/** Calls at most once per interval, and always with the final value. */
function useThrottled(callback: (value: number) => void): (value: number) => void {
  const latest = useRef(callback);
  const pending = useRef<number | null>(null);
  const timer = useRef(0);
  useEffect(() => {
    latest.current = callback;
  });

  return (value) => {
    pending.current = value;
    if (timer.current) return;
    const flush = () => {
      timer.current = 0;
      if (pending.current === null) return;
      latest.current(pending.current);
      pending.current = null;
      timer.current = window.setTimeout(flush, SEND_INTERVAL);
    };
    flush();
  };
}
