import type { LucideIcon } from 'lucide-react';
import { create } from 'zustand';

/** Something Klanz itself has to say. */
export interface Notice {
  icon: LucideIcon;
  title: string;
  body: string;
}

const DURATION = 10_000;

export const useNotice = create<{ notice: Notice | null }>(() => ({ notice: null }));

let timer = 0;

export function announce(notice: Notice): void {
  window.clearTimeout(timer);
  useNotice.setState({ notice });
  timer = window.setTimeout(dismissNotice, DURATION);
}

export function dismissNotice(): void {
  useNotice.setState({ notice: null });
}
