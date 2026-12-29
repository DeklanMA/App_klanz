import { FolderOpen, Repeat2 } from 'lucide-react';
import { useState } from 'react';
import { commands, run } from '@/ipc/commands';
import type { PictureFormat } from '@/ipc/types';
import { cx } from '@/lib/cx';
import { useSettings } from '@/settings/store';
import { EmptyState, PanelButton } from './EmptyState';
import { fileName, isPicture } from './files';

const FORMATS: Record<PictureFormat, string> = {
  png: 'PNG',
  jpeg: 'JPG',
  webp: 'WebP',
  bmp: 'BMP',
};

interface Props {
  paths: string[];
  onChange: (paths: string[]) => void;
}

/** Saves pictures in another format, next to the originals. */
export function ConvertPanel({ paths, onChange }: Props) {
  const shelved = useSettings((settings) => settings.shelf.files).filter(isPicture);
  const [format, setFormat] = useState<PictureFormat>('png');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ files: string[]; error?: string } | null>(null);
  const [saved] = result?.files ?? [];

  const convert = async () => {
    setBusy(true);
    try {
      setResult({ files: await commands.convertImages(paths, format) });
      onChange([]);
    } catch (error) {
      setResult({ files: [], error: String(error) });
    }
    setBusy(false);
  };

  if (paths.length === 0) {
    return (
      <EmptyState icon={Repeat2}>
        {result && !result.error
          ? `Saved ${result.files.length === 1 ? fileName(saved ?? '') : `${result.files.length} pictures`}`
          : 'Drop PNG, JPG, WebP or BMP pictures here'}
        {saved ? (
          <PanelButton onClick={() => run(commands.revealItem(saved))}>
            <FolderOpen className="mr-1.5 inline size-3.5" />
            Show in folder
          </PanelButton>
        ) : (
          shelved.length > 0 && (
            <PanelButton onClick={() => onChange(shelved)}>
              Use {shelved.length} from the shelf
            </PanelButton>
          )
        )}
      </EmptyState>
    );
  }
  return (
    <div className="flex h-full flex-col gap-2">
      <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1 text-xs">
        {paths.map((path) => (
          <li key={path} className="truncate rounded-lg bg-white/6 px-3 py-1.5">
            {fileName(path)}
          </li>
        ))}
      </ul>
      {result?.error && <p className="truncate text-[11px] text-red-400">{result.error}</p>}
      <footer className="flex items-center gap-1.5">
        {(Object.entries(FORMATS) as [PictureFormat, string][]).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === format}
            className={cx(
              'rounded-full px-2.5 py-1 text-[11px] font-semibold',
              id === format ? 'bg-accent text-on-accent' : 'bg-white/8 hover:bg-white/15',
            )}
            onClick={() => setFormat(id)}
          >
            {label}
          </button>
        ))}
        <span className="flex-1" />
        <PanelButton onClick={() => onChange([])}>Clear</PanelButton>
        <PanelButton disabled={busy} onClick={() => void convert()}>
          {busy ? 'Converting…' : 'Convert'}
        </PanelButton>
      </footer>
    </div>
  );
}
