import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

export function Title({ children, side }: { children: ReactNode; side?: ReactNode }) {
  return (
    <header className="flex min-h-6 items-center justify-between gap-2">
      <h2 className="text-[13px] font-bold">{children}</h2>
      {side}
    </header>
  );
}

export function Separator() {
  return <hr className="my-3 border-0 border-t border-white/12" />;
}

export function Caption({ children }: { children: ReactNode }) {
  return <h3 className="mb-1.5 text-[11px] font-semibold text-white/50">{children}</h3>;
}

/** The last row of a panel, leading to the matching Windows settings. */
export function MoreRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="-mx-1.5 flex w-[calc(100%+12px)] items-center justify-between rounded-lg px-1.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
      onClick={onClick}
    >
      {label}
      <ChevronRight className="size-3.5 text-white/50" />
    </button>
  );
}

export function Pill(props: {
  children: ReactNode;
  accent?: boolean;
  title?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={props.title}
      className={cx(
        'rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors',
        props.accent
          ? 'bg-accent/35 text-sky-200 hover:bg-accent/55'
          : 'bg-white/14 hover:bg-white/25',
      )}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

/** A round icon that is coloured while its feature is on. */
export function Orb(props: {
  children: ReactNode;
  label: string;
  on?: boolean;
  color?: string;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      aria-pressed={props.on}
      title={props.label}
      disabled={props.disabled}
      className={cx(
        'grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-200',
        props.on ? (props.color ?? 'bg-accent') : 'bg-white/14 enabled:hover:bg-white/25',
        props.className,
      )}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}
