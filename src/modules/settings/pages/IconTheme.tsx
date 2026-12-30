import type { IconStyle } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { updateSettings, useSettings } from '@/settings/store';
import { FolderIcon } from '@/ui/FolderIcon';
import { IconTile } from '@/ui/IconTile';
import { Group, Row, SegmentedRow } from '../controls';

const STYLES: Record<IconStyle, string> = {
  vivid: 'App colours',
  light: 'Light',
  dark: 'Dark',
  tinted: 'Tinted',
  glass: 'Glass',
  plain: 'Original',
};

const FOLDER_COLORS: Record<string, string> = {
  '#3b9cff': 'Blue',
  '#8e6bff': 'Purple',
  '#ff6fa3': 'Pink',
  '#ff7a59': 'Coral',
  '#ffb938': 'Amber',
  '#3ecf8e': 'Green',
  '#8d99ae': 'Slate',
};

/** Shown until the user has pinned something. */
const SAMPLES = ['Microsoft.Windows.Explorer', 'shell:Downloads', 'shell:RecycleBinFolder'];

export function IconTheme() {
  const { iconStyle, iconShape, folderColor } = useSettings((settings) => settings.appearance);
  const pinned = useSettings((settings) => settings.dock.pinned);
  const samples = [...pinned.map(({ id }) => id), ...SAMPLES].slice(0, 3);
  const set = (patch: Parameters<typeof updateSettings>[0]['appearance']) =>
    updateSettings({ appearance: patch });

  return (
    <Group title="Icon theme">
      <div role="radiogroup" aria-label="Icon style" className="grid grid-cols-3 gap-2 p-3">
        {(Object.entries(STYLES) as [IconStyle, string][]).map(([style, name]) => (
          <button
            key={style}
            type="button"
            role="radio"
            aria-checked={style === iconStyle}
            className={cx(
              'rounded-xl border p-2 text-center text-[11px] font-semibold transition-colors',
              style === iconStyle
                ? 'border-accent bg-accent/15 ring-1 ring-accent'
                : 'border-line hover:bg-fill',
            )}
            onClick={() => set({ iconStyle: style })}
          >
            <span className="mb-1.5 flex justify-center gap-1 rounded-lg bg-linear-to-br from-[#25405c] to-[#3d6384] px-1 py-2.5">
              {samples.map((id) => (
                <IconTile key={id} id={id} style={style} className="size-6" />
              ))}
            </span>
            {name}
          </button>
        ))}
      </div>
      <SegmentedRow
        label="Icon shape"
        hint="For the dock and the launcher."
        value={iconShape}
        options={{ rounded: 'Rounded', circle: 'Circle', square: 'Square' }}
        onChange={(shape) => set({ iconShape: shape })}
      />
      <Row label="Folder colour" hint="For folders in Klanz. Windows keeps its own in Explorer.">
        <button
          type="button"
          aria-pressed={folderColor === null}
          className={cx(
            'rounded-lg px-2 py-1 text-xs font-medium',
            folderColor === null ? 'bg-ink/20' : 'text-muted hover:text-ink',
          )}
          onClick={() => set({ folderColor: null })}
        >
          Windows
        </button>
        {Object.entries(FOLDER_COLORS).map(([color, name]) => (
          <button
            key={color}
            type="button"
            aria-label={name}
            aria-pressed={color === folderColor}
            className={cx('rounded-lg p-0.5', color === folderColor && 'ring-2 ring-accent')}
            onClick={() => set({ folderColor: color })}
          >
            <FolderIcon id="" color={color} className="size-6" />
          </button>
        ))}
        <input
          type="color"
          aria-label="Custom folder colour"
          className="h-6 w-7 bg-transparent"
          value={folderColor ?? '#3b9cff'}
          onChange={(event) => set({ folderColor: event.target.value })}
        />
      </Row>
    </Group>
  );
}
