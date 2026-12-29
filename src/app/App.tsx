import { lazy, Suspense } from 'react';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ErrorBoundary } from './ErrorBoundary';

/** One entry per window label created by `src-tauri/src/overlay`. */
const windows = {
  dock: lazy(() => import('@/modules/dock/Dock')),
  island: lazy(() => import('@/modules/island/Island')),
  spotlight: lazy(() => import('@/modules/spotlight/Spotlight')),
  widgets: lazy(() => import('@/modules/widgets/Widgets')),
  settings: lazy(() => import('@/modules/settings/SettingsWindow')),
};

export function App({ label }: { label: string }) {
  // Further displays have windows of their own, such as `dock:DISPLAY2`.
  const name = label.split(':')[0] ?? label;
  if (!(name in windows)) throw new Error(`unknown window "${label}"`);
  const Module = windows[name as keyof typeof windows];
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <Suspense>
          <Module />
        </Suspense>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
