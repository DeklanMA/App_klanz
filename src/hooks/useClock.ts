import { useSettings } from '@/settings/store';
import { clockParts } from '@/lib/format';
import { useNow } from './useNow';

/** The current time the way the user prefers to read it. */
export function useClock() {
  const now = useNow('minute');
  const clock24h = useSettings((settings) => settings.appearance.clock24h);
  return { now, ...clockParts(now, clock24h) };
}
