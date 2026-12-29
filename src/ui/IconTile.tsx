import type { IconShape, IconStyle } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { useSettings } from '@/settings/store';
import { AppIcon } from './AppIcon';

export const SHAPES: Record<IconShape, string> = {
  rounded: 'rounded-[24%]',
  circle: 'rounded-full',
  square: 'rounded-[10%]',
};

/** Tile and icon. Only plain CSS, so a theme costs neither memory nor files. */
const STYLES: Record<IconStyle, { tile: string; icon?: string }> = {
  light: { tile: 'bg-linear-to-b from-white to-[#dfe5ee] shadow-md ring-1 ring-black/10' },
  dark: { tile: 'bg-linear-to-b from-[#3b3d44] to-[#17181c] shadow-md ring-1 ring-white/12' },
  tinted: {
    tile: 'isolate bg-linear-to-b from-[color-mix(in_srgb,var(--accent)_78%,white)] to-[color-mix(in_srgb,var(--accent)_72%,black)] shadow-md ring-1 ring-white/20',
    icon: 'mix-blend-luminosity brightness-110',
  },
  glass: {
    tile: 'bg-linear-to-br from-white/45 to-white/12 shadow-md ring-1 ring-white/45 ring-inset',
  },
  plain: { tile: '' },
};

interface Props {
  id: string;
  className?: string;
  /** Overrides the user's choice, for showing the alternatives. */
  style?: IconStyle;
}

/** An app's icon in the style the user chose. */
export function IconTile({ id, className, style }: Props) {
  const { iconStyle, iconShape } = useSettings((settings) => settings.appearance);
  const chosen = style ?? iconStyle;
  const { tile, icon } = STYLES[chosen];
  // A circle has less room in its corners.
  const size =
    chosen === 'plain' ? 'size-full' : iconShape === 'circle' ? 'size-[62%]' : 'size-[74%]';
  return (
    <span className={cx('grid shrink-0 place-items-center', SHAPES[iconShape], tile, className)}>
      <AppIcon id={id} className={cx(size, icon)} />
    </span>
  );
}
