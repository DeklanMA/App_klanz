import { Download, Folder, type LucideIcon, Recycle, Settings, Terminal } from 'lucide-react';

export interface SystemTile {
  glyph: LucideIcon;
  /** Drawn as a shape instead of an outline. */
  filled?: boolean;
  color: string;
  /** Follows the folder colour the user chose. */
  folder?: boolean;
}

/** Parts of Windows get a glyph of ours, as their own icons have no logo. */
const TILES: [prefix: string, tile: SystemTile][] = [
  ['microsoft.windows.explorer', { glyph: Folder, filled: true, color: '#ffb224', folder: true }],
  ['shell:downloads', { glyph: Download, color: '#2f6bff', folder: true }],
  ['shell:recyclebinfolder', { glyph: Recycle, color: '#17b3b0' }],
  ['microsoft.windowsterminal', { glyph: Terminal, color: '#3a3f4d' }],
  ['windows.immersivecontrolpanel', { glyph: Settings, color: '#7d8796' }],
];

export function systemTile(id: string): SystemTile | undefined {
  const name = id.toLowerCase();
  return TILES.find(([prefix]) => name.startsWith(prefix))?.[1];
}
