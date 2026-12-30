import type { ComponentType } from 'react';
import type { WidgetKind } from '@/ipc/types';
import { AgendaWidget } from './AgendaWidget';
import { BatteryBar, BatteryWidget } from './BatteryWidget';
import { CalendarWidget, DayWidget, WeekWidget } from './CalendarWidget';
import {
  AnalogClock,
  CardClock,
  ClockWidget,
  DialClock,
  FlipClock,
  StackedClock,
  ThinClock,
  WordClock,
} from './ClockWidget';
import { NetworkSpeed, NetworkWidget } from './NetworkWidget';
import { SystemSummary, SystemWidget } from './SystemWidget';
import { CpuBar, CpuGraph, CpuWidget, MemoryBar, MemoryGraph, MemoryWidget } from './UsageWidgets';
import { PlainWeather, WeatherRow, WeatherWidget } from './WeatherWidget';

export interface WidgetStyle {
  id: string;
  name: string;
  component: ComponentType;
  /** What it is drawn for; the user can resize it. */
  width: number;
  height: number;
  /** Drawn straight on the wallpaper, without a panel. */
  bare?: boolean;
}

interface WidgetDefinition {
  label: string;
  usesMetrics?: boolean;
  /** The first one is the default. */
  styles: [WidgetStyle, ...WidgetStyle[]];
}

const SQUARE = { width: 160, height: 160 };
const FLAT = { width: 260, height: 110 };
const WIDE = { width: 340, height: 110 };

export const widgetKinds: Record<WidgetKind, WidgetDefinition> = {
  clock: {
    label: 'Clock',
    styles: [
      {
        id: 'classic',
        name: 'Classic',
        component: ClockWidget,
        width: 400,
        height: 170,
        bare: true,
      },
      { id: 'thin', name: 'Thin', component: ThinClock, width: 360, height: 150, bare: true },
      {
        id: 'stacked',
        name: 'Stacked',
        component: StackedClock,
        width: 200,
        height: 260,
        bare: true,
      },
      { id: 'words', name: 'In words', component: WordClock, width: 380, height: 160, bare: true },
      { id: 'flip', name: 'Flip', component: FlipClock, width: 320, height: 150, bare: true },
      { id: 'dial', name: 'Dial', component: DialClock, width: 220, height: 220, bare: true },
      { id: 'analog', name: 'Analog', component: AnalogClock, width: 200, height: 200 },
      { id: 'card', name: 'Card', component: CardClock, width: 360, height: 120 },
    ],
  },
  calendar: {
    label: 'Calendar',
    styles: [
      { id: 'month', name: 'Month', component: CalendarWidget, ...SQUARE },
      { id: 'day', name: 'Day', component: DayWidget, ...SQUARE },
      { id: 'week', name: 'Week', component: WeekWidget, width: 340, height: 120 },
      { id: 'agenda', name: 'Up next', component: AgendaWidget, width: 300, height: 180 },
    ],
  },
  weather: {
    label: 'Weather',
    styles: [
      { id: 'tile', name: 'Tile', component: WeatherWidget, ...SQUARE },
      { id: 'row', name: 'Row', component: WeatherRow, width: 320, height: 110 },
      { id: 'plain', name: 'Plain', component: PlainWeather, width: 240, height: 140, bare: true },
    ],
  },
  cpu: {
    label: 'CPU',
    usesMetrics: true,
    styles: [
      { id: 'ring', name: 'Ring', component: CpuWidget, ...SQUARE },
      { id: 'bar', name: 'Bar', component: CpuBar, ...FLAT },
      { id: 'graph', name: 'Graph', component: CpuGraph, ...FLAT },
    ],
  },
  memory: {
    label: 'Memory',
    usesMetrics: true,
    styles: [
      { id: 'ring', name: 'Ring', component: MemoryWidget, ...SQUARE },
      { id: 'bar', name: 'Bar', component: MemoryBar, ...FLAT },
      { id: 'graph', name: 'Graph', component: MemoryGraph, ...FLAT },
    ],
  },
  network: {
    label: 'Network',
    usesMetrics: true,
    styles: [
      { id: 'graph', name: 'Graphs', component: NetworkWidget, ...WIDE },
      { id: 'speed', name: 'Speed', component: NetworkSpeed, ...SQUARE },
    ],
  },
  battery: {
    label: 'Battery',
    usesMetrics: true,
    styles: [
      { id: 'ring', name: 'Ring', component: BatteryWidget, ...SQUARE },
      { id: 'bar', name: 'Bar', component: BatteryBar, ...FLAT },
    ],
  },
  system: {
    label: 'System',
    styles: [
      { id: 'list', name: 'List', component: SystemWidget, width: 340, height: 180 },
      { id: 'summary', name: 'Summary', component: SystemSummary, width: 180, height: 180 },
    ],
  },
};

export function styleOf(kind: WidgetKind, id: string): WidgetStyle {
  const { styles } = widgetKinds[kind];
  return styles.find((style) => style.id === id) ?? styles[0];
}
