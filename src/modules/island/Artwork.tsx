import { Music } from 'lucide-react';
import { assets } from '@/ipc/assets';
import type { Media } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { AppIcon } from '@/ui/AppIcon';

interface Props {
  media: Media;
  className: string;
  badgeClass: string;
}

/** The cover, badged with the player it comes from. */
export function Artwork({ media, className, badgeClass }: Props) {
  return (
    <span className={cx('relative block shrink-0', className)}>
      {media.artwork === null ? (
        <span className="grid size-full place-items-center rounded-[inherit] bg-white/15">
          <Music className="size-1/2" />
        </span>
      ) : (
        <img
          src={assets.artwork(media.artwork)}
          alt=""
          className="size-full rounded-[inherit] object-cover"
        />
      )}
      <AppIcon id={media.app} className={cx('absolute -right-1 -bottom-1', badgeClass)} />
    </span>
  );
}
