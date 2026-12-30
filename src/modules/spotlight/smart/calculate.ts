/** Arithmetic as people type it, in English and Indonesian notation. */

export interface Calculation {
  value: number;
  /** The sum as it was understood, so that a misread number is noticed. */
  reading: string;
}

type Token = { number: number } | { symbol: string };

export const MULTIPLIERS: Record<string, number> = {
  k: 1e3,
  rb: 1e3,
  ribu: 1e3,
  jt: 1e6,
  juta: 1e6,
  miliar: 1e9,
};
const TOKEN =
  /\s*(?:(\d[\d.,]*|\.\d+)\s*(k|rb|ribu|jt|juta|miliar)?(?![a-z0-9])|([-+*/^%()×÷−])|(x)(?=[\s\d(.])|(of|dari)(?![a-z]))/iy;
const SAME: Record<string, string> = { '*': '×', x: '×', '/': '÷', '−': '-', of: '×', dari: '×' };

/** `null` for anything that is not a sum, a lone number included. */
export function calculate(text: string): Calculation | null {
  const tokens = tokenize(text.trim().replace(/=$/, ''));
  if (!tokens || tokens.length < 2) return null;
  const value = new Parser(tokens).parse();
  if (value === null || !Number.isFinite(value)) return null;
  // Hides what binary fractions add, as in 0.1 + 0.2.
  return { value: Number(value.toPrecision(12)), reading: read(tokens) };
}

export const formatNumber = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 10 });

/**
 * `1,500,000`, `1.500.000`, `1.500,75` and `2,5` are all clear. A lone
 * `1.234` is read as a fraction, but `125.000` as thousands.
 */
export function readNumber(text: string): number | null {
  if (/^0\d/.test(text)) return null;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) return Number(text.replace(/,/g, ''));
  if (/^\d{1,3}(\.\d{3})+,\d+$|^\d{1,3}(\.\d{3}){2,}$|^\d{1,3}\.000$/.test(text)) {
    return Number(text.replace(/\./g, '').replace(',', '.'));
  }
  if (/^\d+,\d+$/.test(text)) return Number(text.replace(',', '.'));
  return /^(\d+(\.\d+)?|\.\d+)$/.test(text) ? Number(text) : null;
}

function tokenize(text: string): Token[] | null {
  const tokens: Token[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const match = TOKEN.exec(text);
    if (!match) return null;
    const [, digits, multiplier = '', ...symbols] = match;
    if (digits) {
      const number = readNumber(digits);
      if (number === null) return null;
      tokens.push({ number: number * (MULTIPLIERS[multiplier.toLowerCase()] ?? 1) });
    } else {
      const symbol = symbols.find(Boolean)?.toLowerCase() ?? '';
      tokens.push({ symbol: SAME[symbol] ?? symbol });
    }
  }
  return tokens;
}

function read(tokens: Token[]): string {
  return tokens
    .map((token) => ('number' in token ? formatNumber(token.number) : token.symbol))
    .join(' ')
    .replace(/\( /g, '(')
    .replace(/ ([)%])/g, '$1');
}

/** Each method returns `null` once the text makes no sense. */
class Parser {
  private at = 0;
  private readonly tokens: Token[];

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  parse(): number | null {
    const value = this.sum();
    return this.at === this.tokens.length ? value : null;
  }

  private take(...symbols: string[]): string | null {
    const token = this.tokens[this.at];
    if (!token || !('symbol' in token) || !symbols.includes(token.symbol)) return null;
    this.at += 1;
    return token.symbol;
  }

  private sum(): number | null {
    let total = this.product();
    for (;;) {
      const sign = this.take('+', '-');
      if (!sign || total === null) return total;
      const from = this.at;
      const next = this.product();
      if (next === null) return null;
      // 200 - 10% takes a tenth of the 200 away.
      const amount: number = this.isPercentage(from) ? total * next : next;
      total += sign === '+' ? amount : -amount;
    }
  }

  /** Whether everything since `from` is one number and its percent sign. */
  private isPercentage(from: number): boolean {
    const last = this.tokens[this.at - 1];
    return this.at - from === 2 && !!last && 'symbol' in last && last.symbol === '%';
  }

  private product(): number | null {
    let total = this.signed();
    for (;;) {
      const symbol = this.take('×', '÷');
      if (!symbol || total === null) return total;
      const next = this.signed();
      if (next === null) return null;
      total = symbol === '×' ? total * next : total / next;
    }
  }

  private signed(): number | null {
    if (this.take('-')) {
      const value = this.signed();
      return value === null ? null : -value;
    }
    const base = this.percent();
    if (base === null || !this.take('^')) return base;
    const exponent = this.signed();
    return exponent === null ? null : base ** exponent;
  }

  private percent(): number | null {
    const value = this.single();
    return value !== null && this.take('%') ? value / 100 : value;
  }

  private single(): number | null {
    if (this.take('(')) {
      const value = this.sum();
      return this.take(')') ? value : null;
    }
    const token = this.tokens[this.at];
    if (!token || !('number' in token)) return null;
    this.at += 1;
    return token.number;
  }
}
