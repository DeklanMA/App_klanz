interface Props {
  label: string;
  /** 0 to 100. */
  percent: number;
  detail?: string;
}

/** A single value against its maximum, for flat widgets. */
export function Bar({ label, percent, detail }: Props) {
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="flex h-full flex-col justify-center gap-[8cqh] px-[7cqw]"
    >
      <div className="flex items-baseline gap-2 text-[max(10px,min(5.5cqw,14cqh))]">
        <span className="font-semibold">{label}</span>
        <span className="min-w-0 flex-1 truncate text-muted tabular-nums">{detail}</span>
        <span className="font-display text-[1.9em] leading-none font-semibold tabular-nums">
          {Math.round(percent)}%
        </span>
      </div>
      <div className="h-[max(6px,9cqh)] overflow-hidden rounded-full bg-fill">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-700"
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
    </div>
  );
}
