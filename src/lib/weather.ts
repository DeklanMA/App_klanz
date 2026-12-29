import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import type { Place, TemperatureUnit } from '@/ipc/types';

export interface Weather {
  temperature: number;
  high: number;
  low: number;
  description: string;
  icon: LucideIcon;
}

interface ForecastResponse {
  current: { temperature_2m: number; weather_code: number; is_day: 0 | 1 };
  daily: { temperature_2m_max: number[]; temperature_2m_min: number[] };
}

interface GeocodingResponse {
  results?: {
    name: string;
    admin1?: string;
    country?: string;
    latitude: number;
    longitude: number;
  }[];
}

/** Open-Meteo needs no account or key; it receives nothing but coordinates. */
export async function fetchWeather(
  { latitude, longitude }: Place,
  unit: TemperatureUnit,
  signal: AbortSignal,
): Promise<Weather> {
  const { current, daily } = await getJson<ForecastResponse>(
    'https://api.open-meteo.com/v1/forecast',
    {
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m,weather_code,is_day',
      daily: 'temperature_2m_max,temperature_2m_min',
      temperature_unit: unit,
      timezone: 'auto',
      forecast_days: '1',
    },
    signal,
  );
  return {
    temperature: current.temperature_2m,
    high: daily.temperature_2m_max[0] ?? current.temperature_2m,
    low: daily.temperature_2m_min[0] ?? current.temperature_2m,
    ...describeWeather(current.weather_code, current.is_day === 1),
  };
}

export async function searchPlaces(name: string, signal: AbortSignal): Promise<Place[]> {
  const { results = [] } = await getJson<GeocodingResponse>(
    'https://geocoding-api.open-meteo.com/v1/search',
    { name, count: '5' },
    signal,
  );
  return results.map((place) => ({
    name: [place.name, place.admin1, place.country].filter(Boolean).join(', '),
    latitude: place.latitude,
    longitude: place.longitude,
  }));
}

async function getJson<T>(
  url: string,
  parameters: Record<string, string>,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch(`${url}?${new URLSearchParams(parameters)}`, { signal });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return (await response.json()) as T;
}

/** Interprets WMO weather codes, https://open-meteo.com/en/docs. */
export function describeWeather(
  code: number,
  isDay: boolean,
): { description: string; icon: LucideIcon } {
  if (code === 0) return { description: 'Clear', icon: isDay ? Sun : Moon };
  if (code <= 2) return { description: 'Partly cloudy', icon: isDay ? CloudSun : CloudMoon };
  if (code === 3) return { description: 'Cloudy', icon: Cloud };
  if (code <= 48) return { description: 'Fog', icon: CloudFog };
  if (code <= 57) return { description: 'Drizzle', icon: CloudDrizzle };
  if (code <= 67) return { description: 'Rain', icon: CloudRain };
  if (code <= 77) return { description: 'Snow', icon: CloudSnow };
  if (code <= 82) return { description: 'Showers', icon: CloudRain };
  if (code <= 86) return { description: 'Snow showers', icon: CloudSnow };
  return { description: 'Thunderstorm', icon: CloudLightning };
}
