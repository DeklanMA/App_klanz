import { commands } from '@/ipc/commands';
import type { Settings } from '@/ipc/types';
import { startPhase } from '@/lib/focusTimer';
import { updateSettings } from '@/settings/store';
import type { Action } from './suggest';

export async function perform(action: Action, settings: Settings): Promise<void> {
  switch (action.type) {
    case 'none':
      return;
    case 'copy':
      return navigator.clipboard.writeText(action.text);
    case 'open':
      await commands.runAction(action.target);
      return;
    case 'media':
      await commands.controlMedia(action.command);
      return;
    case 'mute':
      await commands.setVolume({ muted: action.muted });
      return;
    case 'volume':
      await commands.setVolume({ level: action.level, muted: false });
      return;
    case 'timer': {
      const { minutes } = action;
      if (minutes === null) {
        updateSettings({ focus: { timer: null } });
        return;
      }
      const focus = { ...settings.focus, workMinutes: minutes };
      updateSettings({
        focus: { workMinutes: minutes, timer: startPhase(focus, 'work', Date.now()) },
      });
      return;
    }
    case 'event':
      updateSettings({
        agenda: {
          events: [...settings.agenda.events, { ...action.event, id: crypto.randomUUID() }],
        },
      });
  }
}
