import { expect, it } from 'vitest';
import { systemTile } from './systemTiles';

it('knows the parts of Windows by the start of their id', () => {
  expect(systemTile('Microsoft.WindowsTerminal_8wekyb3d8bbwe!App')?.color).toBe('#3a3f4d');
  expect(systemTile('shell:Downloads')?.folder).toBe(true);
  expect(systemTile('Microsoft.VisualStudioCode')).toBeUndefined();
});
