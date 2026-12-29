import { describe, expect, it } from 'vitest';
import { parseBackup } from './backup';

describe('parseBackup', () => {
  it('keeps known sections only', () => {
    expect(parseBackup('{"dock":{"iconSize":40},"other":{},"island":3}')).toEqual({
      dock: { iconSize: 40 },
    });
  });

  it('rejects other files', () => {
    expect(() => parseBackup('[]')).toThrow();
    expect(() => parseBackup('null')).toThrow();
  });
});
