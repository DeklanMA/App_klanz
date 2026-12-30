import { describe, expect, it } from 'vitest';
import type { AgendaEvent } from '@/ipc/types';
import { agendaEvents, describeRepeat } from './agenda';
import { dateKey } from './calendar';

const NOW = new Date(2026, 11, 30, 12).getTime();
const entry = (patch: Partial<AgendaEvent>): AgendaEvent => ({
  id: 'a',
  date: '2026-12-30',
  title: 'Test',
  time: null,
  repeat: 'never',
  ...patch,
});
const days = (patch: Partial<AgendaEvent>) =>
  agendaEvents([entry(patch)], NOW).map(({ start }) => dateKey(new Date(start)));

describe('agendaEvents', () => {
  it('keeps a single event on its day, however long ago', () => {
    expect(days({ date: '2020-02-01' })).toEqual(['2020-02-01']);
    expect(days({ date: 'nonsense', repeat: 'weekly' })).toEqual([]);
  });

  it('repeats on the same weekday', () => {
    expect(days({ repeat: 'weekly' }).slice(0, 3)).toEqual([
      '2026-12-30',
      '2027-01-06',
      '2027-01-13',
    ]);
  });

  it('repeats on the same date, or the last day of shorter months', () => {
    expect(days({ date: '2026-12-31', repeat: 'monthly' }).slice(0, 4)).toEqual([
      '2026-12-31',
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ]);
    expect(days({ date: '2024-02-29', repeat: 'yearly' })).toEqual([
      '2026-02-28',
      '2027-02-28',
      '2028-02-29',
    ]);
  });

  it('starts at the given time', () => {
    const [event] = agendaEvents([entry({ time: '09:30' })], NOW);
    expect(event).toMatchObject({
      allDay: false,
      entry: 'a',
      start: new Date(2026, 11, 30, 9, 30).getTime(),
    });
  });
});

describe('describeRepeat', () => {
  it('names the day', () => {
    expect(describeRepeat('2026-12-30', 'weekly')).toBe('Every Wednesday');
    expect(describeRepeat('2026-12-30', 'yearly')).toBe('Every year on December 30');
  });
});
