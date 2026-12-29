import { useEffect } from 'react';
import { create } from 'zustand';
import { commands, run } from '@/ipc/commands';
import { on } from '@/ipc/events';
import type { Metrics } from '@/ipc/types';

export const HISTORY_LENGTH = 40;

interface MetricsState {
  latest: Metrics | null;
  /** Oldest first. */
  history: Metrics[];
}

export const useMetricsStore = create<MetricsState>(() => ({ latest: null, history: [] }));

let users = 0;
let stop: (() => void) | null = null;

/**
 * Keeps metrics flowing while any component needs them. The backend stops
 * sampling once no window is subscribed.
 */
export function useMetricsSubscription(active = true): void {
  useEffect(() => {
    if (!active) return;
    users += 1;
    if (users === 1) {
      stop = on('metrics', (latest) =>
        useMetricsStore.setState(({ history }) => ({
          latest,
          history: [...history.slice(1 - HISTORY_LENGTH), latest],
        })),
      );
      run(commands.subscribeMetrics(true));
    }
    return () => {
      users -= 1;
      if (users > 0) return;
      stop?.();
      stop = null;
      run(commands.subscribeMetrics(false));
    };
  }, [active]);
}
