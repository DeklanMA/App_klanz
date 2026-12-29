import { useEffect, useState } from 'react';
import { on } from '@/ipc/events';
import type { Volume } from '@/ipc/types';

const DURATION = 1_600;

/** The volume, for a moment after the user changed it with a key. */
export function useShownVolume(): Volume | null {
  const [volume, setVolume] = useState<Volume | null>(null);

  useEffect(() => {
    let timer = 0;
    const stop = on('volume:shown', (next) => {
      window.clearTimeout(timer);
      setVolume(next);
      timer = window.setTimeout(() => setVolume(null), DURATION);
    });
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, []);

  return volume;
}
