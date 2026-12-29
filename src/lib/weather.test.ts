import { expect, it } from 'vitest';
import { describeWeather } from './weather';

it('interprets weather codes', () => {
  const describe = (code: number) => describeWeather(code, true).description;
  expect([0, 2, 3, 45, 55, 63, 75, 81, 86, 95].map(describe)).toEqual([
    'Clear',
    'Partly cloudy',
    'Cloudy',
    'Fog',
    'Drizzle',
    'Rain',
    'Snow',
    'Showers',
    'Snow showers',
    'Thunderstorm',
  ]);
  expect(describeWeather(0, true).icon).not.toBe(describeWeather(0, false).icon);
});
