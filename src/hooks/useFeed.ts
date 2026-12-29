import { useEffect, useState } from 'react';

/**
 * Follows a value owned by the backend: loads the current one, then listens.
 * Both arguments must be stable, so define them outside the component.
 */
export function useFeed<T>(
  load: () => Promise<T>,
  subscribe: (handler: (value: T) => void) => () => void,
  initial: T,
): T {
  const [value, setValue] = useState(initial);

  useEffect(() => {
    let settled = false;
    const receive = (next: T) => {
      settled = true;
      setValue(next);
    };
    const stop = subscribe(receive);
    load().then(
      // An event that arrived first is newer than what was loaded.
      (loaded) => !settled && setValue(loaded),
      (error: unknown) => console.error(error),
    );
    return () => {
      settled = true;
      stop();
    };
  }, [load, subscribe]);

  return value;
}
