import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { useNavigation } from '../navigation';
import type { PageId, PageInfo } from '../sections';
import { Switch, type SwitchProps } from '@/ui/Switch';

/** The coloured icon of a page. */
export function Tile({ page, className }: { page: PageInfo; className?: string }) {
  const Icon = page.icon;
  return (
    <span
      className={cx(
        'grid shrink-0 place-items-center bg-linear-to-b text-white shadow-sm',
        page.tile,
        className ?? 'size-5.5 rounded-md [&>svg]:size-3',
      )}
    >
      <Icon />
    </span>
  );
}

/** A choice shown as a picture. */
export function ChoiceCard(props: {
  name: string;
  description: string;
  selected: boolean;
  picture: ReactNode;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={props.selected}
      className={cx(
        'flex flex-col rounded-xl border p-2.5 text-left transition-colors',
        props.selected
          ? 'border-accent bg-accent/15 ring-1 ring-accent'
          : 'border-line bg-raised hover:bg-fill',
      )}
      onClick={props.onSelect}
    >
      <span className="relative mb-2 block h-14 w-full overflow-hidden rounded-lg border border-white/15 bg-linear-to-br from-[#25405c] to-[#3d6384]">
        {props.picture}
      </span>
      <span className="text-xs font-semibold">{props.name}</span>
      <span className="mt-1 text-[11px] leading-snug text-muted">{props.description}</span>
    </button>
  );
}

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section>
      {title && <h2 className="mb-2 px-1 text-xs font-medium text-muted">{title}</h2>}
      <div className="divide-y divide-line rounded-xl border border-line bg-raised">{children}</div>
    </section>
  );
}

interface RowProps {
  label: string;
  /** Shown next to the label. */
  value?: string;
  hint?: ReactNode;
  children?: ReactNode;
}

export function Row({ label, value, hint, children }: RowProps) {
  return (
    <div className="flex min-h-13 items-center justify-between gap-6 px-4 py-2.5">
      <div className="min-w-0">
        <p className="text-xs font-semibold">
          {label}
          {value && <span className="font-normal text-muted tabular-nums"> · {value}</span>}
        </p>
        {hint && <p className="mt-0.5 text-[11px] leading-snug text-muted">{hint}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

export function ToggleRow({ hint, ...toggle }: SwitchProps & { hint?: ReactNode }) {
  return (
    <Row label={toggle.label} hint={hint}>
      <Switch {...toggle} />
    </Row>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  hint?: string;
  options: Record<T, string>;
  onChange: (value: T) => void;
}

export function SegmentedRow<T extends string>(props: SegmentedProps<T>) {
  return (
    <Row label={props.label} hint={props.hint}>
      <div role="radiogroup" aria-label={props.label} className="flex rounded-lg bg-fill p-0.5">
        {(Object.entries(props.options) as [T, string][]).map(([value, text]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={value === props.value}
            className={cx(
              'rounded-md px-3 py-1 text-xs font-medium transition-colors',
              value === props.value ? 'bg-ink/20 shadow-sm' : 'text-muted hover:text-ink',
            )}
            onClick={() => props.onChange(value)}
          >
            {text}
          </button>
        ))}
      </div>
    </Row>
  );
}

interface SliderProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}

export function SliderRow({ label, hint, value, format, onChange, ...range }: SliderProps) {
  return (
    <Row label={label} value={format(value)} hint={hint}>
      <input
        type="range"
        aria-label={label}
        className="w-48 accent-accent"
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        {...range}
      />
    </Row>
  );
}

/** Leads to the page that has the actual settings. */
export function LinkRow({ page, ...row }: { label: string; hint: string; page: PageId }) {
  const navigate = useNavigation();
  return (
    <Row {...row}>
      <Button onClick={() => navigate(page)}>Open ↗</Button>
    </Row>
  );
}

export function Button(props: {
  children: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cx(
        'rounded-lg border border-line bg-fill px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-75 disabled:opacity-40',
        props.danger && 'text-[#ff453a]',
      )}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

export const inputClass =
  'rounded-lg border border-line bg-surface px-2.5 py-1.5 outline-none focus:border-accent';
