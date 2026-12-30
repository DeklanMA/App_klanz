import type { Holiday, HolidayKind } from '@/lib/holidays';
import { cx } from '@/lib/cx';

/** Text colour of a date, on dark surfaces. */
export const HOLIDAY_TEXT: Record<HolidayKind, string> = {
  public: 'text-red-400',
  joint: 'text-orange-300',
  observance: '',
};

export const HOLIDAY_DOT: Record<HolidayKind, string> = {
  public: 'bg-red-400',
  joint: 'bg-orange-300',
  observance: 'bg-white/50',
};

const BADGE: Record<HolidayKind, string> = {
  public: 'bg-red-500/25 text-red-200',
  joint: 'bg-orange-400/25 text-orange-200',
  observance: 'bg-white/12 text-white/65',
};

export function HolidayBadge({ kind, label }: Holiday) {
  return (
    <span className={cx('shrink-0 rounded-full px-1.5 py-px text-[9px] font-bold', BADGE[kind])}>
      {label}
    </span>
  );
}
