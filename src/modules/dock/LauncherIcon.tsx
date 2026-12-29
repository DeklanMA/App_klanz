import { cx } from '@/lib/cx';
import { useSettings } from '@/settings/store';
import { SHAPES } from '@/ui/IconTile';

/** The first tile of the dock, which opens search. */
export function LauncherIcon() {
  const shape = useSettings((settings) => settings.appearance.iconShape);
  return (
    <span
      className={cx(
        'grid size-full grid-cols-2 gap-[8%] bg-linear-to-b from-[#3a3b40] to-[#17181b] p-[22%] shadow-md ring-1 ring-white/10',
        SHAPES[shape],
      )}
    >
      {[0, 1, 2, 3].map((tile) => (
        <span
          key={tile}
          className={cx(
            'rounded-[28%]',
            tile === 3 ? 'bg-accent' : tile === 0 ? 'bg-white' : 'bg-white/70',
          )}
        />
      ))}
    </span>
  );
}
