const RADIUS = 42;
/** Three quarters of a circle, opening downwards. */
const SWEEP = 0.75;

interface Props {
  label: string;
  /** 0 to 100. */
  percent: number;
  detail?: string;
}

/** A single value against its maximum. */
export function Gauge({ label, percent, detail }: Props) {
  const arc = (share: number) => `${share * SWEEP * 100} 100`;
  const stroke = {
    cx: 50,
    cy: 50,
    r: RADIUS,
    pathLength: 100,
    fill: 'none',
    strokeWidth: 8,
    strokeLinecap: 'round' as const,
  };
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="relative grid h-full place-items-center p-[9cqmin]"
    >
      <svg viewBox="0 0 100 100" className="size-full rotate-[135deg]">
        <circle {...stroke} className="stroke-fill" strokeDasharray={arc(1)} />
        {percent >= 1 && (
          <circle
            {...stroke}
            className="stroke-accent transition-[stroke-dasharray] duration-700"
            strokeDasharray={arc(Math.min(percent, 100) / 100)}
          />
        )}
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="font-display text-[20cqmin] leading-none font-semibold tabular-nums">
          {Math.round(percent)}%
        </span>
        <span className="mt-[2cqmin] text-[max(10px,7.5cqmin)] text-muted">{label}</span>
      </div>
      {detail && (
        <span className="absolute bottom-[8cqmin] text-[max(9px,6.5cqmin)] text-muted tabular-nums">
          {detail}
        </span>
      )}
    </div>
  );
}
