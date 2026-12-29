import { useCallback, useEffect, useState } from 'react';
import { refreshControls } from '@/hooks/useControls';
import { commands, run } from '@/ipc/commands';
import { on } from '@/ipc/events';

export type PanelId = 'tray' | 'wifi' | 'sound' | 'control' | 'calendar' | 'monitor' | 'spaces';

export interface OpenPanel {
  id: PanelId;
  /** Centre of the button it belongs to. */
  center: number;
}

/** At most one panel is open; a click anywhere else closes it. */
export function usePanel() {
  const [panel, setPanel] = useState<OpenPanel | null>(null);
  const open = panel !== null;

  useEffect(() => {
    if (!open) return;
    run(refreshControls());
    run(commands.watchPanel(true));
    const stop = on('panel:dismissed', () => setPanel(null));
    return () => {
      stop();
      run(commands.watchPanel(false));
    };
  }, [open]);

  return {
    panel,
    toggle: useCallback(
      (id: PanelId, center: number) =>
        setPanel((current) => (current?.id === id ? null : { id, center })),
      [],
    ),
    /** Replaces the open panel, keeping its place. */
    show: useCallback((id: PanelId) => setPanel((current) => current && { ...current, id }), []),
    close: useCallback(() => setPanel(null), []),
  };
}
