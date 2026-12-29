import type { Place, PrayerMethod } from '@/ipc/types';

export const PRAYERS = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
export type PrayerName = (typeof PRAYERS)[number];

export interface PrayerTime {
  name: PrayerName;
  /** Unix time in milliseconds. */
  at: number;
}

interface Method {
  label: string;
  /** Degrees of the sun below the horizon. */
  fajr: number;
  /** Degrees, or minutes after Maghrib. */
  isha: number | { minutes: number };
  /** Minutes of precaution added to each time, and taken off sunrise. */
  margin?: number;
}

export const METHODS: Record<PrayerMethod, Method> = {
  kemenag: { label: 'Kemenag (Indonesia)', fajr: 20, isha: 18, margin: 2 },
  muslimWorldLeague: { label: 'Muslim World League', fajr: 18, isha: 17 },
  ummAlQura: { label: 'Umm al-Qura (Makkah)', fajr: 18.5, isha: { minutes: 90 } },
  egypt: { label: 'Egyptian Authority', fajr: 19.5, isha: 17.5 },
  karachi: { label: 'University of Karachi', fajr: 18, isha: 18 },
  northAmerica: { label: 'ISNA (North America)', fajr: 15, isha: 15 },
};

const HOUR = 3_600_000;
const MINUTE = 60_000;
/** The sun's radius plus how far air bends its light. */
const HORIZON = 0.833;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degrees = (value: number) => (value * 180) / Math.PI;
const sin = (value: number) => Math.sin(radians(value));
const cos = (value: number) => Math.cos(radians(value));

/**
 * Times for a local calendar date, computed from the sun's position. Where
 * the sun does not go low enough in summer, a time is left out.
 */
export function prayerTimes(
  date: Date,
  { latitude, longitude }: Pick<Place, 'latitude' | 'longitude'>,
  method: PrayerMethod,
  hanafi = false,
): PrayerTime[] {
  const midnight = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const { fajr, isha, margin = 0 } = METHODS[method];

  /** Refines a rough hour, as the sun moves on while the day passes. */
  const settle = (rough: number, compute: (noon: number, declination: number) => number) => {
    let hour = rough - longitude / 15;
    for (let round = 0; round < 3; round += 1) {
      const { declination, equation } = sunAt(midnight + hour * HOUR);
      hour = compute(12 - longitude / 15 - equation, declination);
    }
    return midnight + hour * HOUR;
  };
  const atAltitude = (rough: number, altitude: (declination: number) => number, side: 1 | -1) =>
    settle(rough, (noon, declination) => {
      const cosine =
        (sin(altitude(declination)) - sin(latitude) * sin(declination)) /
        (cos(latitude) * cos(declination));
      return noon + (side * degrees(Math.acos(cosine))) / 15;
    });

  const shadow = hanafi ? 2 : 1;
  const maghrib = atAltitude(18, () => -HORIZON, 1);
  const times: Record<PrayerName, number> = {
    Fajr: atAltitude(5, () => -fajr, -1),
    Sunrise: atAltitude(6, () => -HORIZON, -1) - 2 * margin * MINUTE,
    Dhuhr: settle(12, (noon) => noon),
    Asr: atAltitude(
      15,
      (declination) =>
        degrees(Math.atan(1 / (shadow + Math.tan(radians(Math.abs(latitude - declination)))))),
      1,
    ),
    Maghrib: maghrib,
    Isha:
      typeof isha === 'number' ? atAltitude(19, () => -isha, 1) : maghrib + isha.minutes * MINUTE,
  };
  return PRAYERS.map((name) => ({
    name,
    at: Math.round((times[name] + margin * MINUTE) / MINUTE) * MINUTE,
  })).filter(({ at }) => Number.isFinite(at));
}

/** Low-precision formulas of the Astronomical Almanac, good to a second. */
function sunAt(instant: number): { declination: number; equation: number } {
  const days = instant / 86_400_000 - 10_957.5;
  const anomaly = 357.529 + 0.98560028 * days;
  const mean = 280.459 + 0.98564736 * days;
  const longitude = mean + 1.915 * sin(anomaly) + 0.02 * sin(2 * anomaly);
  const tilt = 23.439 - 0.00000036 * days;
  const ascension = degrees(Math.atan2(cos(tilt) * sin(longitude), cos(longitude)));
  const difference = mean - ascension;
  return {
    declination: degrees(Math.asin(sin(tilt) * sin(longitude))),
    // Into the range of half a day around zero.
    equation: (difference - 360 * Math.round(difference / 360)) / 15,
  };
}

/** The next prayer, tomorrow's first one after Isha. Sunrise is no prayer. */
export function nextPrayer(
  now: Date,
  place: Place,
  method: PrayerMethod,
  hanafi: boolean,
): PrayerTime | null {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return (
    [now, tomorrow]
      .flatMap((date) => prayerTimes(date, place, method, hanafi))
      .find(({ name, at }) => name !== 'Sunrise' && at > now.getTime()) ?? null
  );
}

export function hijriDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/** Whether the sun is up; a plain day is assumed without a place. */
export function isDaytime(now: Date, place: Place | null): boolean {
  if (!place) return now.getHours() >= 6 && now.getHours() < 18;
  const times = prayerTimes(now, place, 'muslimWorldLeague');
  const at = (wanted: PrayerName) => times.find(({ name }) => name === wanted)?.at;
  const [sunrise, sunset] = [at('Sunrise'), at('Maghrib')];
  if (sunrise === undefined || sunset === undefined) return now.getHours() >= 6;
  return now.getTime() >= sunrise && now.getTime() < sunset;
}
