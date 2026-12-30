import { AppWindow } from 'lucide-react';
import { useState } from 'react';
import { assets } from '@/ipc/assets';
import { cx } from '@/lib/cx';
import { useSettings } from '@/settings/store';
import { FolderIcon, looksLikeFolder } from './FolderIcon';

interface Props {
  id: string;
  className?: string;
  /** For callers that know; otherwise the name has to tell. */
  folder?: boolean;
  /** Fills the whole tile with the colours of the logo. */
  badge?: boolean;
}

/** An application's or file's own icon, with a neutral fallback. */
export function AppIcon({ id, className, folder = looksLikeFolder(id), badge }: Props) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const folderColor = useSettings((settings) => settings.appearance.folderColor);
  if (folder && folderColor)
    return <FolderIcon id={id} color={folderColor} className={className} />;
  if (failedId === id) return <AppWindow className={cx('text-muted', className)} />;
  return (
    <img
      src={badge ? assets.badge(id) : assets.icon(id)}
      alt=""
      draggable={false}
      className={cx('object-contain', className)}
      onError={() => setFailedId(id)}
    />
  );
}
