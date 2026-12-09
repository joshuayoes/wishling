import { addLocalDays, DAY_MS, HOUR_MS, isSameLocalDay, startOfLocalDay } from './time';
import type { DailyStepRecord, Wishling } from './wishling';

export const DAILY_STEP_GOAL = 10_000;

/** Where daily step counts come from: the real pedometer (expo-sensors) or a simulated script. */
export interface DailyStepSource {
  getStepsForDay(dayStartMs: number, dayEndMs: number): Promise<number>;
}

/**
 * Upserts the day's step total, keeping the larger count, so a later backfill with a lower
 * number never erases a step goal already reached (e.g. the on-stage pantomime).
 */
function upsertStepRecord(records: Array<DailyStepRecord>, dayStartMs: number, steps: number): Array<DailyStepRecord> | null {
  const existing = records.find((record) => record.dayStartMs === dayStartMs);
  if (existing && existing.steps >= steps) return null;
  const others = records.filter((record) => record.dayStartMs !== dayStartMs);
  return [...others, { dayStartMs, steps }].sort((first, second) => first.dayStartMs - second.dayStartMs);
}

/**
 * Records `steps` for `dayStartMs`'s day (the evidence that a short day was violated, not missing)
 * and, when the goal is met, adds a 'steps' check-in for that day unless one already fed it.
 * No-op (same object) when the Wishling is dead, the day is before hatching, or nothing changes.
 *
 * `at` is when the goal was reached; it defaults to noon of that day so a simulated
 * day's feeding never lands in the future relative to the clock.
 */
export function applyDailySteps(
  wishling: Wishling,
  dayStartMs: number,
  steps: number,
  goal: number = DAILY_STEP_GOAL,
  at: number = startOfLocalDay(dayStartMs) + 12 * HOUR_MS
): Wishling {
  if (wishling.diedAt !== null) return wishling;
  const dayStart = startOfLocalDay(dayStartMs);
  if (addLocalDays(dayStart, 1) <= wishling.createdAt) return wishling;

  const safeSteps = Math.max(0, Math.floor(steps));
  const records = upsertStepRecord(wishling.dailySteps ?? [], dayStart, safeSteps);
  const alreadyFed = wishling.checkIns.some((checkIn) => checkIn.source !== 'slip' && isSameLocalDay(checkIn.at, dayStart));
  const addCheckIn = safeSteps >= goal && !alreadyFed;
  if (records === null && !addCheckIn) return wishling;

  return {
    ...wishling,
    dailySteps: records ?? wishling.dailySteps ?? [],
    checkIns: addCheckIn
      ? [...wishling.checkIns, { at: Math.max(at, wishling.createdAt), source: 'steps', stepCount: safeSteps }]
      : wishling.checkIns,
  };
}

export type SimulatedStepScript = {
  /** Local-day start that `dailySteps[0]` refers to. */
  originDayStartMs: number;
  /** Steps for each day from the origin, e.g. [11_200, 10_400, 3_100]. */
  dailySteps: Array<number>;
  /** Steps for days outside the script: a fixed number or a function of the day index. Defaults to 0. */
  defaultSteps?: number | ((dayIndex: number) => number);
};

/** Fake step counts per simulated day, for the demo and the simulator (no pedometer). */
export function createSimulatedStepSource(script: SimulatedStepScript): DailyStepSource {
  const originDayStart = startOfLocalDay(script.originDayStartMs);
  return {
    async getStepsForDay(dayStartMs: number) {
      const dayStart = startOfLocalDay(dayStartMs);
      // Round so DST days (23h/25h) still map to whole indices.
      const dayIndex = Math.round((dayStart - originDayStart) / DAY_MS);
      const scripted = script.dailySteps[dayIndex];
      if (scripted !== undefined) return scripted;
      const fallback = script.defaultSteps ?? 0;
      return typeof fallback === 'function' ? fallback(dayIndex) : fallback;
    },
  };
}

/** Local-day starts from `fromMs`'s day up to (not including) `toMs`'s day: the days to backfill after a time-skip. */
export function completedDayStartsBetween(fromMs: number, toMs: number): Array<number> {
  const dayStarts: Array<number> = [];
  const endDayStart = startOfLocalDay(toMs);
  for (let dayStart = startOfLocalDay(fromMs); dayStart < endDayStart; dayStart = addLocalDays(dayStart, 1)) {
    dayStarts.push(dayStart);
  }
  return dayStarts;
}
