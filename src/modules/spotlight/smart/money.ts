import { MULTIPLIERS, readNumber } from './calculate';
import type { Rates } from './rates';

export interface Question {
  /** Nothing was given in a question such as `idr to usd`. */
  amount: number | null;
  /** ISO codes such as `IDR`. */
  from: string;
  to: string;
}

export interface Exchange {
  amount: number;
  from: string;
  value: number;
  to: string;
}

const NAMES: Record<string, string> = {
  IDR: 'rp|rupiah',
  USD: '$|us$|dolar|dollar|dollars|dolar as|dolar amerika|us dollar',
  EUR: '€|euro|euros',
  GBP: '£|pound|pounds|poundsterling|pon|pound sterling',
  JPY: '¥|yen',
  CNY: 'yuan|rmb|renminbi',
  KRW: '₩|won',
  INR: '₹|rupee|rupees',
  SGD: 's$|dolar singapura|singapore dollar|dolar singapore',
  AUD: 'a$|dolar australia|australian dollar',
  MYR: 'rm|ringgit',
  THB: '฿|baht',
  VND: '₫|dong',
  PHP: '₱|peso',
  SAR: 'riyal|real|riyal saudi',
  AED: 'dirham',
  CHF: 'franc',
  HKD: 'hk$|dolar hongkong|dolar hong kong',
  TRY: 'lira',
};

const CODES = new Map(Intl.supportedValuesOf('currency').map((code) => [code.toLowerCase(), code]));
for (const [code, names] of Object.entries(NAMES)) {
  for (const name of names.split('|')) CODES.set(name, code);
}

/** Only said in Indonesian, and so about rupiah unless told otherwise. */
const INDONESIAN = /^(?:rb|ribu|jt|juta|miliar)$/i;

/** Reads `100 usd to idr`, `Rp 50.000 ke dolar` `20 dolar` or `idr to usd`. */
export function readMoney(text: string): Question | null {
  const [left = '', right, ...more] = text.trim().split(/\s+(?:to|in|ke|jadi)\s+|\s*=\s*/i);
  if (more.length > 0) return null;
  const number = /(\d[\d.,]*)(?:\s*(k|rb|ribu|jt|juta|miliar)(?![a-z]))?/i.exec(left);
  const [found = '', digits = '', multiplier = ''] = number ?? [];
  const name = left.replace(found, ' ').trim().replace(/\s+/g, ' ').toLowerCase();
  const from = CODES.get(name) ?? (!name && INDONESIAN.test(multiplier) ? 'IDR' : undefined);
  // An amount alone, such as "20 dolar", is about rupiah.
  const usual =
    number && name && from && from in NAMES ? (from === 'IDR' ? 'USD' : 'IDR') : undefined;
  const to = right === undefined ? usual : CODES.get(right.toLowerCase());
  if (!from || !to || from === to) return null;
  if (!number) return { amount: null, from, to };

  // Rupiah have no cents worth typing, so 1.500 can only be thousands.
  const whole = from === 'IDR' && /^\d{1,3}(\.\d{3})+$/.test(digits);
  const amount = readNumber(whole ? digits.replace(/\./g, '') : digits);
  if (amount === null) return null;
  return { amount: amount * (MULTIPLIERS[multiplier.toLowerCase()] ?? 1), from, to };
}

/** `null` if one of the currencies has no rate. */
export function exchange({ amount, from, to }: Question, { rates }: Rates): Exchange | null {
  const [cost, worth] = [rates[from], rates[to]];
  if (!cost || !worth) return null;
  if (amount !== null) return { amount, from, value: (amount / cost) * worth, to };
  // One dollar in rupiah says more than one rupiah in dollars.
  return worth >= cost
    ? { amount: 1, from, value: worth / cost, to }
    : { amount: 1, from: to, value: cost / worth, to: from };
}

/** Two decimals, or more for what would be nothing otherwise. */
export const roundMoney = (value: number) =>
  Math.abs(value) >= 1 ? Math.round(value * 100) / 100 : Number(value.toPrecision(3));
