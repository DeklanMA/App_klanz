/** Exchange rates, which change once a day. */

export interface Rates {
  /** How much of each currency a US dollar buys. */
  rates: Record<string, number>;
  /** Unix times in milliseconds. */
  updated: number;
  next: number;
}

interface Response {
  result: string;
  time_last_update_unix: number;
  time_next_update_unix: number;
  rates: Record<string, number>;
}

const URL = 'https://open.er-api.com/v6/latest/USD';
const STORE = 'klanz:rates';
const TIMEOUT = 8_000;

let known: Rates | null = null;
let pending: Promise<Rates> | null = null;

/**
 * Always asks for the whole list, so nobody learns what is being converted.
 * While offline, older rates are better than none; their date is shown.
 */
export async function getRates(): Promise<Rates> {
  known ??= stored();
  if (known && Date.now() < known.next) return known;
  pending ??= download().finally(() => {
    pending = null;
  });
  try {
    known = await pending;
  } catch (error) {
    if (!known) throw error;
  }
  return known;
}

async function download(): Promise<Rates> {
  const response = await fetch(URL, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!response.ok) throw new Error(`Exchange rates: ${response.status}`);
  const body = (await response.json()) as Response;
  if (body.result !== 'success') throw new Error(`Exchange rates: ${body.result}`);
  const rates: Rates = {
    rates: body.rates,
    updated: body.time_last_update_unix * 1000,
    next: body.time_next_update_unix * 1000,
  };
  localStorage.setItem(STORE, JSON.stringify(rates));
  return rates;
}

function stored(): Rates | null {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? 'null') as Rates | null;
  } catch {
    return null;
  }
}
