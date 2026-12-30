import { useState } from 'react';

const WIDTH = 100;
const HEIGHT = 40;
/** Keeps idle noise from looking like heavy traffic. */
const MIN_SCALE = 10 * 1024;

interface Props {
  label: string;
  /** Oldest first. */
  values: number[];
  /** Fixed number of slots, so the line scrolls instead of stretching. */
  slots: number;
  /** The value at the top; by default the highest one. */
  scale?: number;
  format: (value: number) => string;
}

/** One series over time. Pointing at it reads out that moment instead of now. */
export function Sparkline({ label, values, slots, format, ...props }: Props) {
  const [hovered, setHovered] = useState<number | null>(null);
  const scale = props.scale ?? Math.max(MIN_SCALE, ...values);
  const x = (index: number) => ((slots - values.length + index) / (slots - 1)) * WIDTH;
  const y = (value: number) => HEIGHT - 2 - (value / scale) * (HEIGHT - 4);
  const line = values.map((value, index) => `${x(index)},${y(value)}`).join(' ');

  const current = hovered !== null && hovered in values ? hovered : values.length - 1;
  const value = values[current] ?? 0;

  return (
    <figure
      className="flex min-w-0 flex-1 flex-col"
      onPointerLeave={() => setHovered(null)}
      onPointerMove={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const slot = Math.round(((event.clientX - bounds.x) / bounds.width) * (slots - 1));
        const index = slot - (slots - values.length);
        setHovered(Math.max(0, Math.min(index, values.length - 1)));
      }}
    >
      <figcaption className="flex items-baseline justify-between gap-1 text-[11px]">
        <span className="text-muted">{label}</span>
        <span className="font-semibold tabular-nums">{format(value)}</span>
      </figcaption>
      <div className="relative mt-1 min-h-0 flex-1">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
          aria-hidden
        >
          {values.length > 1 && (
            <>
              <polygon
                points={`${x(0)},${HEIGHT} ${line} ${WIDTH},${HEIGHT}`}
                className="fill-accent/15"
              />
              <polyline
                points={line}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                className="stroke-accent"
              />
            </>
          )}
        </svg>
        {hovered !== null && values.length > 0 && (
          <span
            className="absolute size-2 -translate-1/2 rounded-full bg-accent ring-2 ring-raised"
            style={{
              left: `${x(current)}%`,
              top: `${(y(value) / HEIGHT) * 100}%`,
            }}
          />
        )}
      </div>
    </figure>
  );
}
