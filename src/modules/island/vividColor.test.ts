import { expect, it } from 'vitest';
import { vividColor } from './vividColor';

const pixels = (...colors: number[][]) => colors.flatMap((color) => [...color, 255]);

it('picks the dominant hue and ignores greys', () => {
  const grey = [120, 120, 120];
  const green = [60, 200, 60];
  expect(vividColor(pixels(grey, grey, grey, green, green, [200, 40, 40]))).toMatch(/^hsl\(120 /);
});

it('has no colour for black and white covers', () => {
  expect(vividColor(pixels([0, 0, 0], [255, 255, 255], [90, 92, 90]))).toBeNull();
});
