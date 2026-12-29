import { expect, it } from 'vitest';
import { addPaths, fileName, isPicture } from './files';

it('handles Windows paths', () => {
  expect(fileName('C:\\Users\\me\\Photo.JPG')).toBe('Photo.JPG');
  expect(fileName('D:\\Work\\')).toBe('Work');
  expect(isPicture('C:\\a.WebP')).toBe(true);
  expect(isPicture('C:\\a.png.zip')).toBe(false);
  expect(addPaths(['C:\\A.txt'], ['c:\\a.TXT', 'C:\\b.txt'])).toEqual(['C:\\A.txt', 'C:\\b.txt']);
});
