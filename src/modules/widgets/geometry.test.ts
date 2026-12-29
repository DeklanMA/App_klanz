import { expect, it } from 'vitest';
import { MIN_SIZE, moved, resized } from './geometry';

const screen = { width: 1000, height: 600 };
const rect = { x: 100, y: 100, width: 200, height: 150 };

it('moves on the grid and stays on screen', () => {
  expect(moved(rect, { x: 13, y: -4 }, screen)).toMatchObject({ x: 110, y: 100 });
  expect(moved(rect, { x: 5000, y: -5000 }, screen)).toMatchObject({ x: 800, y: 0 });
});

it('resizes within limits', () => {
  expect(resized(rect, { x: 26, y: 0 }, screen)).toMatchObject({ width: 230, height: 150 });
  expect(resized(rect, { x: -900, y: 900 }, screen)).toMatchObject({
    width: MIN_SIZE,
    height: 500,
  });
});

it('pulls back widgets saved on a larger screen', () => {
  expect(moved({ ...rect, x: 3000 }, { x: 0, y: 0 }, screen).x).toBe(800);
});
