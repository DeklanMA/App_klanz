/**
 * Days of a month as rows of a week, padded with `null`.
 * `firstDay` follows `Date.getDay`: 0 is Sunday.
 */
export function monthGrid(year: number, month: number, firstDay: number): (number | null)[][] {
  const offset = (new Date(year, month, 1).getDay() - firstDay + 7) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1;
    return day >= 1 && day <= length ? day : null;
  });
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/** The locale's first day of the week, in `Date.getDay` terms. */
export function firstDayOfWeek(locale = navigator.language): number {
  // Older engines expose a property instead of the standard method.
  const info = new Intl.Locale(locale) as Intl.Locale & {
    getWeekInfo?: () => { firstDay: number };
    weekInfo?: { firstDay: number };
  };
  return ((info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 1) % 7;
}
