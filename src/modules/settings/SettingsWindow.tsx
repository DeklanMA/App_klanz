import { getCurrentWindow } from '@tauri-apps/api/window';
import { motion } from 'framer-motion';
import { Minus, Moon, Square, Sun, X } from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';
import { updateSettings } from '@/settings/store';
import { useIsDark } from '@/theme/useIsDark';
import { NavigationContext } from './navigation';
import { AboutPage } from './pages/AboutPage';
import { AppearancePage } from './pages/AppearancePage';
import { CalendarPage } from './pages/CalendarPage';
import { DisplaysPage } from './pages/DisplaysPage';
import { DockPage } from './pages/DockPage';
import { IslandPage } from './pages/IslandPage';
import { QuietPage } from './pages/QuietPage';
import { SetupPage } from './pages/SetupPage';
import { SpotlightPage } from './pages/SpotlightPage';
import { SystemPage } from './pages/SystemPage';
import { WellnessPage } from './pages/WellnessPage';
import { WidgetsPage } from './pages/WidgetsPage';
import { PAGES, SETUP, type PageId, type PageInfo } from './sections';
import { Sidebar } from './Sidebar';
import { Tile } from './controls';

const COMPONENTS: Record<PageId, ComponentType> = {
  setup: SetupPage,
  system: SystemPage,
  dock: DockPage,
  island: IslandPage,
  appearance: AppearancePage,
  spotlight: SpotlightPage,
  widgets: WidgetsPage,
  displays: DisplaysPage,
  quiet: QuietPage,
  calendar: CalendarPage,
  wellness: WellnessPage,
  about: AboutPage,
};

export default function SettingsWindow() {
  const [selected, setSelected] = useState<PageId>('setup');
  const page = PAGES.find(({ id }) => id === selected) ?? SETUP;
  const Page = COMPONENTS[page.id];

  return (
    <NavigationContext value={setSelected}>
      <div className="flex h-full flex-col bg-surface">
        <TitleBar />
        <div className="flex min-h-0 flex-1">
          <Sidebar selected={page.id} onSelect={setSelected} />
          <main className="flex min-w-0 flex-1 flex-col">
            <PageHeader page={page} />
            {/* A new key per page resets the scroll position. */}
            <motion.div
              key={page.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable] pr-3 pb-6 pl-6"
            >
              <div className="flex flex-col gap-5 pt-4">
                <Page />
              </div>
            </motion.div>
          </main>
        </div>
      </div>
    </NavigationContext>
  );
}

function PageHeader({ page }: { page: PageInfo }) {
  const dark = useIsDark();
  return (
    <header className="mx-6 flex items-center gap-3 border-b border-line pt-4 pb-4">
      <Tile page={page} className="size-8 rounded-[9px] [&>svg]:size-4" />
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-lg leading-tight font-semibold">{page.name}</h1>
        <p className="truncate text-xs text-muted">{page.summary}</p>
      </div>
      <button
        type="button"
        aria-label={dark ? 'Use the light theme' : 'Use the dark theme'}
        title={dark ? 'Light theme' : 'Dark theme'}
        className="grid size-8 place-items-center rounded-lg border border-line bg-raised transition-colors hover:bg-fill"
        onClick={() => updateSettings({ appearance: { theme: dark ? 'light' : 'dark' } })}
      >
        {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
      </button>
    </header>
  );
}

function TitleBar() {
  const current = getCurrentWindow();
  return (
    <div
      data-tauri-drag-region
      className="flex h-8 shrink-0 items-center bg-raised/60 pl-3 text-xs"
    >
      <span data-tauri-drag-region className="flex-1">
        Klanz Settings
      </span>
      <WindowButton label="Minimise" onClick={() => current.minimize()}>
        <Minus className="size-3.5" />
      </WindowButton>
      <WindowButton label="Maximise" onClick={() => current.toggleMaximize()}>
        <Square className="size-2.5" />
      </WindowButton>
      <WindowButton label="Close" danger onClick={() => current.close()}>
        <X className="size-3.5" />
      </WindowButton>
    </div>
  );
}

function WindowButton(props: {
  label: string;
  danger?: boolean;
  children: ReactNode;
  onClick: () => Promise<void>;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      className={`grid h-full w-11 place-items-center transition-colors ${
        props.danger ? 'hover:bg-[#c42b1c] hover:text-white' : 'hover:bg-fill'
      }`}
      onClick={() => void props.onClick()}
    >
      {props.children}
    </button>
  );
}
