import { FixedTone } from '@/hooks/useWallpaperTone';
import { useMetricsSubscription } from '@/hooks/useMetrics';
import type { Widget } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { recentred } from '@/modules/widgets/geometry';
import { styleOf, widgetKinds, type WidgetStyle } from '@/modules/widgets/kinds';
import { Switch } from '@/ui/Switch';

/** Room for a preview, in pixels. */
const STAGE = { width: 150, height: 84 };

interface Props {
  items: Widget[];
  onChange: (items: Widget[]) => void;
}

/** Every widget with its designs, drawn by the widgets themselves. */
export function WidgetGallery({ items, onChange }: Props) {
  useMetricsSubscription();
  const change = (kind: Widget['kind'], patch: Partial<Widget>) =>
    onChange(items.map((item) => (item.kind === kind ? { ...item, ...patch } : item)));

  return items.map((item) => {
    const { label, styles } = widgetKinds[item.kind];
    const current = styleOf(item.kind, item.style);
    return (
      <section key={item.kind} className="rounded-xl border border-line bg-raised p-3">
        <header className="mb-2.5 flex items-center justify-between px-1">
          <h3 className="text-xs font-semibold">
            {label}
            <span className="font-normal text-muted"> · {current.name}</span>
          </h3>
          <Switch
            label={label}
            checked={item.enabled}
            onChange={(enabled) => change(item.kind, { enabled })}
          />
        </header>
        <div
          role="radiogroup"
          aria-label={`${label} design`}
          className="grid grid-cols-[repeat(auto-fill,minmax(158px,1fr))] gap-2"
        >
          {styles.map((style) => (
            <Choice
              key={style.id}
              style={style}
              selected={item.enabled && style === current}
              onSelect={() =>
                change(item.kind, {
                  enabled: true,
                  // Choosing the same one again keeps the size the user gave it.
                  ...(style !== current && { style: style.id, ...recentred(item, style) }),
                })
              }
            />
          ))}
        </div>
      </section>
    );
  });
}

function Choice(props: { style: WidgetStyle; selected: boolean; onSelect: () => void }) {
  const { component: Preview, name, width, height, bare } = props.style;
  const scale = Math.min(STAGE.width / width, STAGE.height / height);
  return (
    <div
      className={cx(
        'relative rounded-xl border p-1 pb-1.5 transition-colors',
        props.selected
          ? 'border-accent bg-accent/15 ring-1 ring-accent'
          : 'border-line hover:bg-fill',
      )}
    >
      <div
        inert
        className="grid h-24 place-items-center overflow-hidden rounded-lg bg-linear-to-br from-[#25405c] to-[#3d6384]"
      >
        <div style={{ width: width * scale, height: height * scale }}>
          <div
            className={cx(
              '@container-size origin-top-left overflow-hidden rounded-3xl',
              !bare && 'glass',
            )}
            style={{ width, height, scale }}
          >
            <FixedTone value="dark">
              <Preview />
            </FixedTone>
          </div>
        </div>
      </div>
      <p className="mt-1.5 text-center text-[11px] font-medium">{name}</p>
      <button
        type="button"
        role="radio"
        aria-checked={props.selected}
        aria-label={name}
        className="absolute inset-0 rounded-xl"
        onClick={props.onSelect}
      />
    </div>
  );
}
