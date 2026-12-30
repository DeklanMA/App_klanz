import { expect, it } from 'vitest';
import { lowerEdge } from './lowerEdge';

it('follows both corners alike', () => {
  const path = lowerEdge({ width: 446, height: 54, corner: 27 });
  expect(path).toBe('M7.34 40.77A24 24 0 0 0 27 51L419 51A24 24 0 0 0 438.66 40.77');
});
