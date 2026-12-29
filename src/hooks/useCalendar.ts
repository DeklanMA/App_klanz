import { useEffect, useMemo, useState } from 'react';
import { commands } from '@/ipc/commands';
import type { CalendarFeed } from '@/ipc/types';
import { parseCalendar, type CalendarEvent } from '@/lib/ics';
import { useSettings } from '@/settings/store';

const REFRESH = 30 * 60_000;
const DAY = 86_400_000;
/** How much of a calendar is kept, around today. */
const PAST = 60 * DAY;
const FUTURE = 400 * DAY;

export interface CalendarState {
  events: CalendarEvent[];
  /** What went wrong, by the id of the calendar. */
  errors: Record<string, string>;
}

const NOTHING: CalendarState = { events: [], errors: {} };

/** Events of all subscribed calendars, in order. */
export function useCalendar(): CalendarState {
  const feeds = useSettings((settings) => settings.calendar.feeds);
  const [state, setState] = useState(NOTHING);

  useEffect(() => {
    const active = feeds.filter(({ enabled }) => enabled);
    if (active.length === 0) return;
    let cancelled = false;
    const refresh = async () => {
      const results = await Promise.all(active.map(load));
      if (cancelled) return;
      setState({
        events: results.flatMap(({ events }) => events).sort((a, b) => a.start - b.start),
        errors: Object.assign({}, ...results.map(({ errors }) => errors)) as Record<string, string>,
      });
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), REFRESH);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [feeds]);

  return feeds.some(({ enabled }) => enabled) ? state : NOTHING;
}

async function load({ id, url }: CalendarFeed): Promise<CalendarState> {
  try {
    const text = await commands.fetchCalendar(url);
    const now = Date.now();
    const events = parseCalendar(text, now - PAST, now + FUTURE);
    return { events: events.map((event) => ({ ...event, id: `${id} ${event.id}` })), errors: {} };
  } catch (error) {
    return { events: [], errors: { [id]: String(error) } };
  }
}

/** Subscribed events together with those added in the calendar panel. */
export function useAllEvents(): CalendarEvent[] {
  const { events } = useCalendar();
  const own = useSettings((settings) => settings.agenda.events);
  return useMemo(() => {
    const added = own.map(({ id, date, title }) => {
      const start = new Date(`${date}T00:00`).getTime();
      return { id, title, start, end: start + DAY, allDay: true };
    });
    return [...events, ...added].sort((a, b) => a.start - b.start);
  }, [events, own]);
}
