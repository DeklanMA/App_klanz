import { CalendarClock, Coffee, MoonStar, Timer } from 'lucide-react';
import { useAlarm } from '@/hooks/useAlarm';
import { useNow } from '@/hooks/useNow';
import type { CalendarEvent } from '@/lib/ics';
import { nextPrayer } from '@/lib/prayer';
import { updateSettings, useSettings } from '@/settings/store';
import { following, startPhase } from '@/lib/focusTimer';
import { announce } from './notices';
import { NUDGES, restart, useLastNudge, type NudgeKind } from './wellness';

const MINUTE = 60_000;
/** A timer from before the computer was off is over, not waiting. */
const ABANDONED = 15 * MINUTE;

/**
 * Everything the island reminds of. Only the main island does this, or each
 * display would move the focus timer on.
 */
export function useReminders(events: CalendarEvent[], active: boolean): void {
  useFocusTimer(active);
  useEventReminder(events, active);
  usePrayerReminder(active);
  useNudge('stand', active);
  useNudge('water', active);
  useNudge('eyes', active);
}

function useFocusTimer(active: boolean): void {
  const focus = useSettings((settings) => settings.focus);
  const { timer } = focus;
  const next = () => {
    if (!timer?.endsAt) return;
    if (Date.now() - timer.endsAt > ABANDONED) {
      updateSettings({ focus: { timer: null } });
      return;
    }
    const phase = following(timer.phase);
    announce(
      phase === 'rest'
        ? { icon: Coffee, title: 'Time for a break', body: `${focus.restMinutes} minutes to rest` }
        : { icon: Timer, title: 'Back to work', body: `${focus.workMinutes} minutes of focus` },
    );
    updateSettings({ focus: { timer: startPhase(focus, phase, Date.now()) } });
  };
  useAlarm(active ? (timer?.endsAt ?? null) : null, next, true);
}

function useEventReminder(events: CalendarEvent[], active: boolean): void {
  const minutes = useSettings((settings) => settings.calendar.reminder);
  const now = useNow('minute').getTime();
  const lead = minutes * MINUTE;
  const event =
    active && minutes > 0
      ? events.find(({ start, allDay }) => !allDay && start - lead > now - MINUTE)
      : undefined;
  useAlarm(event ? event.start - lead : null, () => {
    if (!event) return;
    announce({ icon: CalendarClock, title: event.title, body: `Starts in ${minutes} minutes` });
  });
}

function usePrayerReminder(active: boolean): void {
  const { method, hanafi, reminders } = useSettings((settings) => settings.prayer);
  const place = useSettings((settings) => settings.widgets.place);
  const now = useNow('minute');
  // Looks a minute back, or the prayer would be over the moment it begins.
  const recently = new Date(now.getTime() - MINUTE);
  const prayer = active && reminders && place ? nextPrayer(recently, place, method, hanafi) : null;
  useAlarm(prayer?.at ?? null, () => {
    if (!prayer || !place) return;
    announce({ icon: MoonStar, title: prayer.name, body: `It is time in ${place.name}` });
  });
}

function useNudge(kind: NudgeKind, active: boolean): void {
  const enabled = useSettings((settings) => settings.wellness.enabled);
  const minutes = useSettings((settings) => settings.wellness[kind]);
  const last = useLastNudge((state) => state[kind]);
  const { icon, label, body } = NUDGES[kind];
  useAlarm(
    active && enabled && minutes > 0 ? last + minutes * MINUTE : null,
    () => {
      announce({ icon, title: label, body });
      restart(kind);
    },
    true,
  );
}
