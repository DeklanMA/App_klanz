import { expect, it } from 'vitest';
import { looksLikeFolder } from './FolderIcon';

it('tells folders from files and apps', () => {
  for (const id of ['shell:Downloads', 'Microsoft.Windows.Explorer', 'C:\\Work', 'D:\\a.b\\Work']) {
    expect(looksLikeFolder(id), id).toBe(true);
  }
  for (const id of ['C:\\Work\\a.txt', 'Chrome', 'shell:AppsFolder\\Chrome']) {
    expect(looksLikeFolder(id), id).toBe(false);
  }
});
