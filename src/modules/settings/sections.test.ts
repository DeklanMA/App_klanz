import { describe, expect, it } from 'vitest';
import { searchSettings } from './sections';

describe('searchSettings', () => {
  it('lists pages before single settings', () => {
    const found = searchSettings(' WIDGETS ').map(({ label }) => label);
    expect(found).toEqual(['Widgets', 'Show widgets', 'Visible widgets']);
  });

  it('leads to the page a setting is on', () => {
    expect(searchSettings('magnif')[0]?.page.id).toBe('dock');
    expect(searchSettings('  ')).toEqual([]);
  });
});
