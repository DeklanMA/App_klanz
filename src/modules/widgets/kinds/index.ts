import type { ComponentType } from 'react';
import type { WidgetKind } from '@/ipc/types';
import { BatteryWidget } from './BatteryWidget';
import { CalendarWidget } from './CalendarWidget';
import { ClockWidget } from './ClockWidget';
import { CpuWidget, MemoryWidget } from './UsageWidgets';
import { NetworkWidget } from './NetworkWidget';
import { SystemWidget } from './SystemWidget';
import { WeatherWidget } from './WeatherWidget';

interface WidgetDefinition {
  label: string;
  component: ComponentType;
  usesMetrics?: boolean;
  /** Drawn straight on the wallpaper, without a panel. */
  bare?: boolean;
}

export const widgetKinds: Record<WidgetKind, WidgetDefinition> = {
  clock: { label: 'Clock', component: ClockWidget, bare: true },
  calendar: { label: 'Calendar', component: CalendarWidget },
  weather: { label: 'Weather', component: WeatherWidget },
  cpu: { label: 'CPU', component: CpuWidget, usesMetrics: true },
  memory: { label: 'Memory', component: MemoryWidget, usesMetrics: true },
  network: { label: 'Network', component: NetworkWidget, usesMetrics: true },
  battery: { label: 'Battery', component: BatteryWidget, usesMetrics: true },
  system: { label: 'System', component: SystemWidget },
};
