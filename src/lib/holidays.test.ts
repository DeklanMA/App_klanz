import { expect, it } from 'vitest';
import { dateKey } from './calendar';
import { holidayDays, holidayOf } from './holidays';

const URL =
  'https://calendar.google.com/calendar/ical/id.indonesian%23holiday%40group.v.calendar.google.com/public/basic.ics';
const OBSERVANCE = 'Perayaan Untuk menyembunyikan, buka Setelan Google Kalender';

it('tells holidays, joint leave and observances apart', () => {
  const label = (title: string, description: string) =>
    holidayOf(URL, { title, description })?.label;
  expect(label('Hari Raya Natal', 'Hari libur nasional')).toBe('Tanggal merah');
  expect(label('Cuti Bersama Natal (Malam Natal)', 'Hari libur nasional')).toBe('Cuti bersama');
  expect(label('Joint Holiday for Good Friday', 'Hari libur nasional')).toBe('Cuti bersama');
  expect(label('Malam Tahun Baru', OBSERVANCE)).toBe('Bukan libur');
});

it('leaves other calendars alone', () => {
  const event = { title: 'Cuti Bersama', description: '' };
  expect(holidayOf('https://example.com/team.ics', event)).toBeUndefined();
});

it('keeps the most important kind of a day', () => {
  const start = new Date(2026, 11, 25).getTime();
  const event = { id: '', title: '', description: '', start, end: start, allDay: true };
  const days = holidayDays([
    { ...event, holiday: { kind: 'observance', label: '' } },
    { ...event, holiday: { kind: 'public', label: '' } },
    { ...event, holiday: { kind: 'joint', label: '' } },
    event,
  ]);
  expect([...days]).toEqual([[dateKey(new Date(start)), 'public']]);
});
