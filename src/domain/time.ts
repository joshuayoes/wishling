export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

/** Local midnight of the day containing `ms`. Days are local so they line up with the pedometer's day. */
export function startOfLocalDay(ms: number): number {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Local midnight `days` days after the day containing `ms` (DST-safe). */
export function addLocalDays(ms: number, days: number): number {
  const date = new Date(startOfLocalDay(ms));
  date.setDate(date.getDate() + days);
  return date.getTime();
}

export function isSameLocalDay(firstMs: number, secondMs: number): boolean {
  return startOfLocalDay(firstMs) === startOfLocalDay(secondMs);
}
