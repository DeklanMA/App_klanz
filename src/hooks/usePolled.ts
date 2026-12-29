import { useCallback, useEffect, useState } from 'react';

/**
 * Loads a value now and then every `interval` ms while mounted. `load` must be
 * stable. Returns the value and a function that loads it again right away.
 */
export function usePolled<T>(
  load: () => Promise<T>,
  interval: number,
): [T | null, () => Promise<void>] {
  const [value, setValue] = useState<T | null>(null);

  const refresh = useCallback(async () => {
    try {
      setValue(await load());
    } catch (error) {
      console.error(error);
    }
  }, [load]);

  useEffect(() => {
    let current = true;
    const update = () =>
      load().then(
        (next) => current && setValue(next),
        (error: unknown) => console.error(error),
      );
    void update();
    const timer = window.setInterval(() => void update(), interval);
    return () => {
      current = false;
      window.clearInterval(timer);
    };
  }, [load, interval]);

  return [value, refresh];
}
