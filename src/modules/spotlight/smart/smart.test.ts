import { describe, expect, it } from 'vitest';
import { calculate } from './calculate';
import { suggest } from './suggest';
import { convert } from './convert';
import { exchange, readMoney, roundMoney } from './money';
import { readEvent } from './readEvent';

const value = (text: string) => calculate(text)?.value;

describe('calculate', () => {
  it('follows the usual order', () => {
    expect(value('125000*12')).toBe(1_500_000);
    expect(value('2 + 3 x 4 =')).toBe(14);
    expect(value('-(2+3)*2')).toBe(-10);
    expect(value('2^3^2')).toBe(512);
    expect(value('0.1+0.2')).toBe(0.3);
  });

  it('reads both ways of writing numbers', () => {
    expect(value('1.500.000 / 2')).toBe(750_000);
    expect(value('1,500,000 / 2')).toBe(750_000);
    expect(value('2,5 * 2')).toBe(5);
    expect(value('1.250,5 * 2')).toBe(2501);
    expect(value('125.000*12')).toBe(1_500_000);
    expect(value('150rb * 2 + 1jt')).toBe(1_300_000);
    expect(calculate('1.5*2')?.reading).toBe('1.5 × 2');
  });

  it('treats percentages like a pocket calculator', () => {
    expect(value('200000 - 10%')).toBe(180_000);
    expect(value('10% dari 200000')).toBe(20_000);
    expect(value('100 + 50% * 2')).toBe(101);
  });

  it('leaves everything else alone', () => {
    for (const text of ['42', '', '2027-01-05', '0812-3456', 'x', '3 +', '1/0', 'c++', '7-zip']) {
      expect(calculate(text), text).toBeNull();
    }
  });
});

describe('convert', () => {
  it('knows units in both languages', () => {
    expect(convert('5 kg to lb')?.value).toBeCloseTo(11.02311);
    expect(convert('100 c ke f')?.value).toBe(212);
    expect(convert('-40 f to c')?.value).toBe(-40);
    expect(convert('2 jam ke menit')?.value).toBe(120);
    expect(convert('10 in to cm')?.value).toBe(25.4);
  });

  it('refuses what does not fit together', () => {
    expect(convert('5 kg to km')).toBeNull();
    expect(convert('5 apples to pears')).toBeNull();
  });
});

describe('money', () => {
  const rates = { rates: { USD: 1, IDR: 16_000, SGD: 1.25 }, updated: 0, next: 0 };
  const ask = (text: string) => {
    const question = readMoney(text);
    const result = question && exchange(question, rates);
    return result && `${result.amount} ${result.from} = ${roundMoney(result.value)} ${result.to}`;
  };

  it.each([
    ['100 usd to idr', '100 USD = 1600000 IDR'],
    ['$20 ke rupiah', '20 USD = 320000 IDR'],
    ['Rp 50.000 ke dolar', '50000 IDR = 3.13 USD'],
    ['1.500 idr to usd', '1500 IDR = 0.0938 USD'],
    ['160rb ke dolar', '160000 IDR = 10 USD'],
    ['100usd to sgd', '100 USD = 125 SGD'],
    ['10 dolar singapura ke rupiah', '10 SGD = 128000 IDR'],
    ['idr to dolar', '1 USD = 16000 IDR'],
    ['20 dolar ke rupiah', '20 USD = 320000 IDR'],
    ['20 dolar', '20 USD = 320000 IDR'],
    ['$1,250.50', '1250.5 USD = 20008000 IDR'],
    ['160rb rupiah', '160000 IDR = 10 USD'],
    ['usd to idr', '1 USD = 16000 IDR'],
  ])('converts %s', (text, expected) => {
    expect(ask(text)).toBe(expected);
  });

  it('leaves everything else alone', () => {
    for (const text of [
      'how to code',
      '5 kg to lb',
      'usd to usd',
      'dolar',
      '100',
      '50rb',
      '50 ke usd',
      '20 dolar ke',
    ]) {
      expect(readMoney(text), text).toBeNull();
    }
  });
});

describe('readEvent', () => {
  /** A Wednesday. */
  const now = new Date(2026, 11, 30, 13, 0);
  const read = (text: string) => {
    const event = readEvent(text, now)?.event;
    return event && [event.title, event.date, event.time, event.repeat].join(' | ');
  };

  it.each([
    ['meeting besok jam 9', 'meeting | 2026-12-31 | 09:00 | never'],
    ['Lunch with Ana tomorrow at 1pm', 'Lunch with Ana | 2026-12-31 | 13:00 | never'],
    ['rapat jumat jam 3', 'rapat | 2027-01-01 | 15:00 | never'],
    ['sahur jam 3 pagi', 'sahur | 2026-12-31 | 03:00 | never'],
    ['makan jam 7 malam', 'makan | 2026-12-30 | 19:00 | never'],
    ['standup tiap senin jam 08.30', 'standup | 2027-01-04 | 08:30 | weekly'],
    ['ultah Budi 12 maret tiap tahun', 'ultah Budi | 2027-03-12 |  | yearly'],
    ['gajian tgl 25 tiap bulan', 'gajian | 2027-01-25 |  | monthly'],
    ['bayar pajak 31/1', 'bayar pajak | 2027-01-31 |  | never'],
    ['servis motor minggu depan', 'servis motor | 2027-01-06 |  | never'],
    ['gereja minggu jam 7', 'gereja | 2027-01-03 | 07:00 | never'],
    ['review rabu jam 9', 'review | 2027-01-06 | 09:00 | never'],
    ['event dentist 2027-02-03', 'dentist | 2027-02-03 |  | never'],
  ])('reads %s', (text, expected) => {
    expect(read(text)).toBe(expected);
  });

  it('needs a title and a moment that exists', () => {
    for (const text of ['besok', 'chrome', 'meeting jam 25', 'x 31 februari', 'obat tiap hari']) {
      expect(read(text), text).toBeUndefined();
    }
  });

  it('is unsure without a time', () => {
    expect(readEvent('laporan 5 januari', now)?.certain).toBe(false);
    expect(readEvent('acara keluarga besok', now)?.certain).toBe(true);
  });
});

describe('suggest', () => {
  const now = new Date(2026, 11, 30, 13, 0);
  const ids = (text: string) => {
    const { first, last } = suggest(text, now);
    return [first.map(({ id }) => id), last.map(({ id }) => id)];
  };

  it('puts clear answers first and guesses last', () => {
    expect(ids('2+2')).toEqual([['answer'], ['web']]);
    expect(ids('mute')).toEqual([['mute'], ['web']]);
    expect(ids('mut')).toEqual([[], ['mute', 'web']]);
    expect(ids('laporan 5 januari')).toEqual([[], ['event', 'web']]);
    expect(ids('github.com')).toEqual([[], ['address', 'web']]);
    expect(ids(' ')).toEqual([[], []]);
  });

  it('passes numbers on within their limits', () => {
    expect(suggest('timer 25', now).first[0]?.action).toEqual({ type: 'timer', minutes: 25 });
    expect(suggest('volume 40', now).first[0]?.action).toEqual({ type: 'volume', level: 40 });
    expect(suggest('timer 999', now).first).toEqual([]);
  });
});
