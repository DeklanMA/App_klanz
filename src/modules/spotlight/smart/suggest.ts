/** What Spotlight offers besides apps and files, worked out from the text. */

import {
  Calculator,
  CalendarPlus,
  Globe,
  type LucideIcon,
  Lock,
  MonitorDown,
  Play,
  Ruler,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  Timer,
  TimerOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AgendaEvent, MediaCommand } from '@/ipc/types';
import { dayOf, describeRepeat } from '@/lib/agenda';
import { calculate, formatNumber } from './calculate';
import { convert } from './convert';
import { readEvent } from './readEvent';

export type Action =
  /** For notes that only inform. */
  | { type: 'none' }
  | { type: 'copy'; text: string }
  | { type: 'open'; target: string }
  | { type: 'media'; command: MediaCommand }
  | { type: 'mute'; muted: boolean }
  | { type: 'volume'; level: number }
  | { type: 'timer'; minutes: number | null }
  | { type: 'clip'; id: string }
  | { type: 'recordClips' }
  | { type: 'snippet'; name: string; text: string }
  | { type: 'event'; event: Omit<AgendaEvent, 'id'> };

export interface Suggestion {
  id: string;
  icon: LucideIcon;
  /** Shown instead of the icon. */
  image?: string;
  title: string;
  detail: string;
  action: Action;
}

export interface Suggestions {
  /** Clear answers, above apps and files. */
  first: Suggestion[];
  /** Guesses, below them. */
  last: Suggestion[];
}

const MAX_TIMER = 180;
/** Shorter texts match too much. */
const MIN_COMMAND = 3;
const ADDRESS =
  /^(?:https?:\/\/\S+|(?:[a-z0-9-]+\.)+(?:com|org|net|id|io|dev|app|ai|co|edu|gov|me|tv)(?:[/:?#]\S*)?)$/i;

const COMMANDS: (Omit<Suggestion, 'detail'> & { words: string[] })[] = [
  {
    id: 'mute',
    icon: VolumeX,
    title: 'Mute',
    words: ['mute', 'bisukan', 'senyap'],
    action: { type: 'mute', muted: true },
  },
  {
    id: 'unmute',
    icon: Volume2,
    title: 'Unmute',
    words: ['unmute', 'bunyikan'],
    action: { type: 'mute', muted: false },
  },
  {
    id: 'play',
    icon: Play,
    title: 'Play or pause',
    words: ['play', 'pause', 'putar', 'jeda'],
    action: { type: 'media', command: 'toggle' },
  },
  {
    id: 'next',
    icon: SkipForward,
    title: 'Next track',
    words: ['next track', 'next song', 'lagu berikutnya', 'skip'],
    action: { type: 'media', command: 'next' },
  },
  {
    id: 'previous',
    icon: SkipBack,
    title: 'Previous track',
    words: ['previous track', 'previous song', 'lagu sebelumnya'],
    action: { type: 'media', command: 'previous' },
  },
  {
    id: 'stop-timer',
    icon: TimerOff,
    title: 'Stop the focus timer',
    words: ['stop timer', 'timer stop', 'matikan timer'],
    action: { type: 'timer', minutes: null },
  },
  {
    id: 'lock',
    icon: Lock,
    title: 'Lock this computer',
    words: ['lock', 'kunci'],
    action: { type: 'open', target: 'klanz:lock' },
  },
  {
    id: 'desktop',
    icon: MonitorDown,
    title: 'Show the desktop',
    words: ['show desktop', 'desktop'],
    action: { type: 'open', target: 'klanz:desktop' },
  },
  {
    id: 'settings',
    icon: Settings,
    title: 'Klanz settings',
    words: ['klanz settings', 'pengaturan klanz'],
    action: { type: 'open', target: 'klanz:settings' },
  },
];

export function suggest(text: string, now: Date): Suggestions {
  const query = text.trim();
  if (!query) return { first: [], last: [] };
  const first: Suggestion[] = [];
  const last: Suggestion[] = [];

  const answer = answerTo(query) ?? withNumber(query);
  if (answer) first.push(answer);

  const lower = query.toLowerCase();
  for (const { words, ...command } of COMMANDS) {
    const suggestion = { ...command, detail: 'Command' };
    if (words.includes(lower)) first.push(suggestion);
    else if (lower.length >= MIN_COMMAND && words.some((word) => word.startsWith(lower))) {
      last.push(suggestion);
    }
  }

  const draft = answer ? null : readEvent(query, now);
  if (draft) (draft.certain ? first : last).push(describeEvent(draft.event));

  if (ADDRESS.test(query)) {
    const target = /^https?:/i.test(query) ? query : `https://${query}`;
    last.push({
      id: 'address',
      icon: Globe,
      title: `Open ${query}`,
      detail: 'Website',
      action: { type: 'open', target },
    });
  }
  last.push({
    id: 'web',
    icon: Search,
    title: `Search the web for “${query}”`,
    detail: 'Google',
    action: {
      type: 'open',
      target: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
    },
  });
  return { first, last };
}

function answerTo(query: string): Suggestion | null {
  const result = calculate(query);
  if (result) {
    return {
      id: 'answer',
      icon: Calculator,
      title: `= ${formatNumber(result.value)}`,
      detail: `${result.reading} · Enter copies`,
      action: { type: 'copy', text: String(result.value) },
    };
  }
  const conversion = convert(query);
  if (!conversion) return null;
  const { value, amount, from, to } = conversion;
  return {
    id: 'answer',
    icon: Ruler,
    title: `= ${formatNumber(value)} ${to}`,
    detail: `${formatNumber(amount)} ${from} · Enter copies`,
    action: { type: 'copy', text: String(value) },
  };
}

/** Commands that take a number. */
function withNumber(query: string): Suggestion | null {
  const timer = /^(?:timer|fokus|focus) (\d{1,3})(?: ?(?:m|min|minutes?|menit))?$/i.exec(query);
  const minutes = Number(timer?.[1] ?? 0);
  if (minutes >= 1 && minutes <= MAX_TIMER) {
    return {
      id: 'timer',
      icon: Timer,
      title: `Focus for ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`,
      detail: 'Command',
      action: { type: 'timer', minutes },
    };
  }
  const volume = /^vol(?:ume)? (\d{1,3}) ?%?$/i.exec(query);
  const level = Number(volume?.[1] ?? 101);
  if (level > 100) return null;
  return {
    id: 'volume',
    icon: Volume2,
    title: `Set the volume to ${level}%`,
    detail: 'Command',
    action: { type: 'volume', level },
  };
}

function describeEvent(event: Omit<AgendaEvent, 'id'>): Suggestion {
  const day = dayOf(event.date).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const parts = [event.time ? `${day}, ${event.time}` : day];
  if (event.repeat !== 'never') parts.push(describeRepeat(event.date, event.repeat));
  return {
    id: 'event',
    icon: CalendarPlus,
    title: `Add “${event.title}”`,
    detail: parts.join(' · '),
    action: { type: 'event', event },
  };
}
