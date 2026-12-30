import { readNumber } from './calculate';

export interface Conversion {
  value: number;
  from: string;
  to: string;
  amount: number;
}

interface Unit {
  kind: string;
  symbol: string;
  /** Size in the base unit of its kind. */
  size: number;
  /** Where its zero is, in the base unit. */
  zero?: number;
}

/** Symbol, size and other names of each unit, by kind. */
const TABLE: Record<string, [symbol: string, size: number, names: string][]> = {
  length: [
    ['mm', 0.001, 'millimeter milimeter'],
    ['cm', 0.01, 'centimeter sentimeter senti'],
    ['m', 1, 'meter meters metre'],
    ['km', 1000, 'kilometer kilometers kilo'],
    ['in', 0.0254, 'inch inches inci'],
    ['ft', 0.3048, 'foot feet kaki'],
    ['yd', 0.9144, 'yard yards'],
    ['mi', 1609.344, 'mile miles mil'],
  ],
  weight: [
    ['mg', 1e-6, 'milligram miligram'],
    ['g', 0.001, 'gram grams gr'],
    ['ons', 0.1, ''],
    ['kg', 1, 'kilogram kilograms'],
    ['t', 1000, 'ton tonne'],
    ['oz', 0.028349523125, 'ounce ounces'],
    ['lb', 0.45359237, 'lbs pound pounds pon'],
  ],
  volume: [
    ['ml', 0.001, 'milliliter mililiter cc'],
    ['l', 1, 'liter liters litre'],
    ['gal', 3.785411784, 'gallon gallons galon'],
  ],
  area: [
    ['m²', 1, 'm2'],
    ['ha', 10_000, 'hectare hektar hektare'],
    ['km²', 1e6, 'km2'],
    ['ft²', 0.09290304, 'ft2 sqft'],
    ['acre', 4046.8564224, 'acres'],
  ],
  speed: [
    ['km/h', 1, 'kmh kph km/jam'],
    ['mph', 1.609344, ''],
    ['m/s', 3.6, ''],
    ['knots', 1.852, 'knot kn'],
  ],
  time: [
    ['s', 1, 'sec second seconds detik'],
    ['min', 60, 'minute minutes menit'],
    ['h', 3600, 'hr hour hours jam'],
    ['days', 86_400, 'day hari'],
    ['weeks', 604_800, 'week minggu'],
  ],
  // As Windows counts them.
  data: [
    ['B', 1, 'byte bytes'],
    ['KB', 1024, ''],
    ['MB', 1024 ** 2, ''],
    ['GB', 1024 ** 3, ''],
    ['TB', 1024 ** 4, ''],
  ],
};

const UNITS = new Map<string, Unit>();
for (const [kind, units] of Object.entries(TABLE)) {
  for (const [symbol, size, names] of units) {
    for (const name of [symbol.toLowerCase(), ...names.split(' ').filter(Boolean)]) {
      UNITS.set(name, { kind, symbol, size });
    }
  }
}
const degrees = (symbol: string, size: number, zero: number, names: string[]) =>
  names.forEach((name) => UNITS.set(name, { kind: 'temperature', symbol, size, zero }));
degrees('°C', 1, 0, ['c', '°c', 'celsius', 'celcius']);
degrees('°F', 5 / 9, -160 / 9, ['f', '°f', 'fahrenheit']);
degrees('K', 1, -273.15, ['kelvin']);

const QUESTION = /^(-?)(\d[\d.,]*)\s*(\S+)\s+(?:to|in|ke|jadi|=)\s+(\S+)$/i;

/** Answers questions such as `5 kg to lb` or `30 c ke f`. */
export function convert(text: string): Conversion | null {
  const [, minus, digits = '', source = '', target = ''] = QUESTION.exec(text.trim()) ?? [];
  const from = UNITS.get(source.toLowerCase());
  const to = UNITS.get(target.toLowerCase());
  const size = readNumber(digits);
  if (!from || !to || size === null || from.kind !== to.kind || from === to) return null;
  const amount = minus ? -size : size;
  const base = amount * from.size + (from.zero ?? 0);
  const value = Number(((base - (to.zero ?? 0)) / to.size).toPrecision(7));
  return { value, amount, from: from.symbol, to: to.symbol };
}
