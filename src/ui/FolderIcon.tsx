import {
  ArrowDownToLine,
  Clapperboard,
  FileText,
  Image,
  Monitor,
  Music,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useId } from 'react';

const GLYPHS: [RegExp, LucideIcon][] = [
  [/downloads?$/i, ArrowDownToLine],
  [/(documents|personal)$/i, FileText],
  [/pictures$/i, Image],
  [/music$/i, Music],
  [/videos?$/i, Clapperboard],
  [/desktop$/i, Monitor],
  [/recyclebinfolder$/i, Trash2],
];

/** Things that look like a folder in the dock and in search. */
const FOLDERS = /^(shell:(?!AppsFolder)|Microsoft\.Windows\.Explorer$)/i;

/**
 * Paths do not say what they are. Without an extension, a folder is the
 * likelier guess.
 */
export const looksLikeFolder = (id: string) =>
  FOLDERS.test(id) || /^[a-z]:\\(?:.*\\)?[^\\.]*$/i.test(id);

/** A folder in the colour the user chose. */
export function FolderIcon({
  id,
  color,
  className,
}: {
  id: string;
  color: string;
  className?: string;
}) {
  const gradient = useId();
  const Glyph = GLYPHS.find(([pattern]) => pattern.test(id))?.[1];
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={`color-mix(in srgb, ${color} 72%, white)`} />
          <stop offset="1" stopColor={color} />
        </linearGradient>
      </defs>
      <path
        d="M4 12a4 4 0 0 1 4-4h10.2a4 4 0 0 1 2.9 1.2L24 12h16a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"
        fill={`color-mix(in srgb, ${color} 74%, black)`}
      />
      <path
        d="M4 20a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"
        fill={`url(#${gradient})`}
      />
      <path d="M8 16.6h32" stroke="white" strokeOpacity="0.45" strokeLinecap="round" />
      {Glyph && (
        <Glyph
          x={16.5}
          y={20.5}
          width={15}
          height={15}
          strokeWidth={2.6}
          color={`color-mix(in srgb, ${color} 45%, black)`}
        />
      )}
    </svg>
  );
}
