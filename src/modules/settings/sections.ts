import {
  AppWindow,
  CalendarDays,
  EyeOff,
  HeartPulse,
  Info,
  LayoutGrid,
  Monitor,
  Palette,
  Pill,
  Search,
  Settings,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

export type PageId =
  | 'setup'
  | 'system'
  | 'displays'
  | 'quiet'
  | 'dock'
  | 'island'
  | 'appearance'
  | 'spotlight'
  | 'widgets'
  | 'calendar'
  | 'wellness'
  | 'about';

export interface PageInfo {
  id: PageId;
  name: string;
  summary: string;
  icon: LucideIcon;
  /** Gradient of the icon's tile. */
  tile: string;
  /** Settings the search field finds. */
  contents: string[];
}

export const SETUP: PageInfo = {
  id: 'setup',
  name: 'Quick Setup',
  summary: 'Pick a preset in one click, or jump straight to a feature.',
  icon: Sparkles,
  tile: 'from-[#34c759] to-[#248a3d]',
  contents: ['Experience mode', 'Full desktop', 'Hybrid', 'Minimal'],
};

export const GROUPS: { title: string; pages: PageInfo[] }[] = [
  {
    title: 'General',
    pages: [
      {
        id: 'system',
        name: 'System & Backup',
        summary: 'Startup, clock format, notifications, backup and reset.',
        icon: Settings,
        tile: 'from-[#98989d] to-[#636366]',
        contents: [
          'Open at startup',
          'Clock format',
          'Do not disturb',
          'Notifications',
          'Export backup',
          'Import backup',
          'Reset settings',
        ],
      },
      {
        id: 'displays',
        name: 'Displays',
        summary: 'Which displays show the dock and the island.',
        icon: Monitor,
        tile: 'from-[#0a84ff] to-[#3f3dc4]',
        contents: ['Main display', 'Dock on all displays', 'Island on all displays'],
      },
      {
        id: 'quiet',
        name: 'Quiet Mode',
        summary: 'Hide the dock or island while certain apps are in front.',
        icon: EyeOff,
        tile: 'from-[#636366] to-[#3a3a3c]',
        contents: ['Quiet apps', 'Hide for an app'],
      },
    ],
  },
  {
    title: 'Appearance & Shell',
    pages: [
      {
        id: 'dock',
        name: 'Dock & Taskbar',
        summary: 'Windows taskbar, dock size, position and behaviour.',
        icon: AppWindow,
        tile: 'from-[#0a84ff] to-[#0060df]',
        contents: [
          'Windows taskbar',
          'Enable dock',
          'Position on screen',
          'Alignment',
          'Icon size',
          'Magnification',
          'Icon spacing',
          'Distance from edge',
          'Hide automatically',
          'Running apps',
          'Reserve screen space for the dock',
          'Status area',
          'Control center',
          'Dock apps',
        ],
      },
      {
        id: 'island',
        name: 'Dynamic Island',
        summary: 'Media, lyrics, notifications and downloads at the top of your screen.',
        icon: Pill,
        tile: 'from-[#ff375f] to-[#d30f45]',
        contents: [
          'Enable island',
          'Position style',
          'Design theme',
          'Island scale',
          'Auto-hide island',
          'Browser tab detection',
          'Reserve screen space for the island',
          'Hide in full screen',
          'Hide and reveal speed',
          'Expand speed',
          'Clock in the island',
          'Volume keys',
          'Idle layout',
          'Tab order',
          'Clipboard history',
          'Music and video',
          'Lyrics',
          'Notifications',
          'Downloads',
          'CPU and RAM',
          'Quick actions',
        ],
      },
      {
        id: 'appearance',
        name: 'Themes',
        summary: 'Light or dark, accent colour, glass and animations.',
        icon: Palette,
        tile: 'from-[#bf5af2] to-[#8944ab]',
        contents: [
          'Theme',
          'Accent colour',
          'Icon style',
          'Icon shape',
          'Folder colour',
          'Transparency',
          'Dock transparency',
          'Blur',
          'Animations',
        ],
      },
      {
        id: 'spotlight',
        name: 'Start & Search',
        summary: 'What the Windows key opens, and where to search.',
        icon: Search,
        tile: 'from-[#5e5ce6] to-[#3f3dc4]',
        contents: [
          'Windows key',
          'Launcher',
          'Shortcut',
          'Files and folders',
          'Extra folders',
          'Calculator',
          'Commands',
          'Quick texts',
        ],
      },
      {
        id: 'widgets',
        name: 'Widgets',
        summary: 'Clock, weather, calendar and system widgets on the desktop.',
        icon: LayoutGrid,
        tile: 'from-[#32ade6] to-[#0077b0]',
        contents: [
          'Show widgets',
          'Lock positions',
          'City',
          'Temperature',
          'Visible widgets',
          'Clock design',
        ],
      },
    ],
  },
  {
    title: 'More',
    pages: [
      {
        id: 'calendar',
        name: 'Calendar & Prayer',
        summary: 'Subscribed calendars, holidays, reminders and prayer times.',
        icon: CalendarDays,
        tile: 'from-[#ff453a] to-[#c02a20]',
        contents: [
          'Add a calendar (ICS)',
          'National holidays',
          'Hijri date',
          'Up next',
          'Event reminders',
          'Prayer times',
          'City',
        ],
      },
      {
        id: 'wellness',
        name: 'Wellness',
        summary: 'Gentle reminders to stand, drink water and rest your eyes.',
        icon: HeartPulse,
        tile: 'from-[#30c0b8] to-[#1a6f9e]',
        contents: ['Break reminders', 'Stand up', 'Drink water', 'Rest your eyes'],
      },
      {
        id: 'about',
        name: 'About',
        summary: 'This version of Klanz and this computer.',
        icon: Info,
        tile: 'from-[#40c8e0] to-[#1f8a9e]',
        contents: ['Version', 'System information'],
      },
    ],
  },
];

export const PAGES: PageInfo[] = [SETUP, ...GROUPS.flatMap(({ pages }) => pages)];

export interface SearchResult {
  page: PageInfo;
  label: string;
}

/** Pages first, then single settings, both in their usual order. */
export function searchSettings(query: string): SearchResult[] {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return [];
  const matches = (text: string) => text.toLowerCase().includes(wanted);
  return [
    ...PAGES.filter(({ name }) => matches(name)).map((page) => ({ page, label: page.name })),
    ...PAGES.flatMap((page) => page.contents.filter(matches).map((label) => ({ page, label }))),
  ];
}
