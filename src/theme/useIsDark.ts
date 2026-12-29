import { useSyncExternalStore } from 'react';
import { useSettings } from '@/settings/store';

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

/** Whether the chosen theme, or else that of Windows, is dark. */
export function useIsDark(): boolean {
  const theme = useSettings((settings) => settings.appearance.theme);
  const system = useSyncExternalStore(
    (notify) => {
      systemDark.addEventListener('change', notify);
      return () => systemDark.removeEventListener('change', notify);
    },
    () => systemDark.matches,
  );
  return theme === 'system' ? system : theme === 'dark';
}
