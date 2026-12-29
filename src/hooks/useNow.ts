import { useEffect, useState } from 'react';

/** The current time, updated exactly when the given unit rolls over. */
export function useNow(unit: 'second' | 'minute'): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const length = unit === 'second' ? 1000 : 60_000;
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          setNow(new Date());
          schedule();
        },
        length - (Date.now() % length),
      );
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [unit]);

  return now;
}
