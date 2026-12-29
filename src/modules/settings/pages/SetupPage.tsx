import { ChevronRight } from 'lucide-react';
import { cx } from '@/lib/cx';
import { updateSettings, useSettings } from '@/settings/store';
import { ChoiceCard, Tile } from '../controls';
import { useNavigation } from '../navigation';
import { activePreset, PRESETS, type PresetId } from '../presets';
import { GROUPS, type PageId } from '../sections';

export function SetupPage() {
  const active = useSettings(activePreset);
  const badges = useBadges();
  const navigate = useNavigation();

  return (
    <>
      <section>
        <h2 className="mb-2 px-1 text-xs font-medium text-muted">Experience Mode</h2>
        <div role="radiogroup" aria-label="Experience mode" className="grid grid-cols-3 gap-2.5">
          {PRESETS.map(({ id, name, description, patch }) => (
            <ChoiceCard
              key={id}
              name={name}
              description={description}
              selected={id === active}
              picture={<PresetPicture id={id} />}
              onSelect={() => updateSettings(patch)}
            />
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-2 px-1 text-xs font-medium text-muted">Explore Features</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {GROUPS.flatMap(({ pages }) => pages).map((page) => (
            <button
              key={page.id}
              type="button"
              className="flex gap-3 rounded-xl border border-line bg-raised p-3 text-left transition-colors hover:bg-fill"
              onClick={() => navigate(page.id)}
            >
              <Tile page={page} className="size-7 rounded-lg [&>svg]:size-3.5" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold">{page.name}</span>
                  {badges[page.id] && (
                    <span className="rounded-full bg-[#30d158]/20 px-2 py-0.5 text-[10px] font-semibold text-[#2aa84a] dark:text-[#30d158]">
                      {badges[page.id]}
                    </span>
                  )}
                  <ChevronRight className="size-3 text-muted" />
                </span>
                <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted">
                  {page.summary}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

/** The state of each feature at a glance. */
function useBadges(): Partial<Record<PageId, string>> {
  const { dock, island, spotlight, widgets, appearance } = useSettings((settings) => settings);
  const shown = widgets.items.filter(({ enabled }) => enabled).length;
  return {
    dock: dock.enabled ? `${dock.iconSize}px` : 'Off',
    island: island.enabled ? 'On' : 'Off',
    spotlight: spotlight.windowsKey ? 'Launcher' : 'Windows Start',
    widgets: widgets.enabled ? `${shown}/${widgets.items.length}` : 'Off',
    appearance: { system: 'System', light: 'Light', dark: 'Dark' }[appearance.theme],
  };
}

function PresetPicture({ id }: { id: PresetId }) {
  return (
    <>
      {id !== 'minimal' && (
        <span className="absolute top-0 left-1/2 h-2 w-8 -translate-x-1/2 rounded-b bg-black" />
      )}
      <span
        className={cx(
          'absolute left-1/2 h-2 -translate-x-1/2 rounded-full border border-white/40 bg-white/40',
          id === 'full' ? 'bottom-1.5 w-20' : 'bottom-4 w-20',
        )}
      />
      {id !== 'full' && (
        <span
          className={cx(
            'absolute inset-x-1.5 rounded-xs bg-white/25',
            id === 'hybrid' ? 'bottom-0.5 h-0.5' : 'bottom-1 h-2',
          )}
        />
      )}
    </>
  );
}
