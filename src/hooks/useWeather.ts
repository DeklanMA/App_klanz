import { useEffect, useState } from 'react';
import { fetchWeather, type Weather } from '@/lib/weather';
import { useSettings } from '@/settings/store';

const REFRESH = 20 * 60_000;
const RETRY = 60_000;

/** Keeps showing the last known weather while a refresh fails. */
export function useWeather(active: boolean) {
  const place = useSettings((settings) => settings.widgets.place);
  const unit = useSettings((settings) => settings.widgets.unit);
  const [state, setState] = useState<{ weather: Weather | null; failed: boolean }>({
    weather: null,
    failed: false,
  });

  useEffect(() => {
    if (!place || !active) return;
    const abort = new AbortController();
    let timer = 0;
    const refresh = async () => {
      let delay = REFRESH;
      try {
        const weather = await fetchWeather(place, unit, abort.signal);
        setState({ weather, failed: false });
      } catch (error) {
        if (abort.signal.aborted) return;
        console.error(error);
        setState(({ weather }) => ({ weather, failed: true }));
        delay = RETRY;
      }
      timer = window.setTimeout(() => void refresh(), delay);
    };
    void refresh();
    return () => {
      abort.abort();
      window.clearTimeout(timer);
    };
  }, [place, unit, active]);

  return state;
}
