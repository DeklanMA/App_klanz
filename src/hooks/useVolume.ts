import { useFeed } from '@/hooks/useFeed';
import { commands, run } from '@/ipc/commands';
import { on } from '@/ipc/events';
import type { Volume } from '@/ipc/types';

const WHEEL_STEP = 4;

const onVolume = (handler: (volume: Volume | null) => void) => on('volume:changed', handler);

/** The system volume, with the usual gestures: click to mute, scroll to change. */
export function useVolume() {
  const volume = useFeed(commands.getVolume, onVolume, null);
  const silent = !volume || volume.muted || volume.level === 0;
  return {
    volume,
    silent,
    label: !volume ? 'No audio device' : silent ? 'Unmute' : `Volume ${volume.level}%`,
    toggle: () => volume && run(commands.setVolume({ muted: !volume.muted })),
    scroll: (deltaY: number) => {
      if (!volume || deltaY === 0) return;
      const level = volume.level - Math.sign(deltaY) * WHEEL_STEP;
      run(commands.setVolume({ level: Math.max(0, Math.min(level, 100)), muted: false }));
    },
  };
}
