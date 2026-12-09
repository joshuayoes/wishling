import { addLocalDays, DAY_MS, HOUR_MS, isSameLocalDay, startOfLocalDay } from './time';
import type { Wishling } from './wishling';

export const DAILY_STEP_GOAL = 10_000;

/** Where daily step counts come from: the real pedometer (expo-sensors, later) or a simulated script. */
export interface DailyStepSource {
  getStepsForDay(dayStartMs: number, dayEndMs: number): Promise<number>;
}

/**
 * Feeds the Wishling for `dayStartMs`'s day if `steps` met the goal.
 * No-op when the goal wasn't met, the Wishling is dead, or that day is already fed
 * (a manual check-in and a step check-in on the same day are still one feeding).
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
  if (steps < goal) return wishling;
  if (wishling.diedAt !== null) return wishling;
  if (at < wishling.createdAt) return wishling;
  const alreadyFed = wishling.checkIns.some((checkIn) => isSameLocalDay(checkIn.at, dayStartMs));
  if (alreadyFed) return wishling;
  return {
    ...wishling,
    checkIns: [...wishling.checkIns, { at, source: 'steps', stepCount: steps }],
  };
}

export type SimulatedStepScript = {
  /** Local-day start that `dailySteps[0]` refers to. */
  originDayStartMs: number;
  /** Steps for each day from the origin, e.g. [11_200, 10_400, 3_100]. */
  dailySteps: Array<number>;
  /** Steps for days outside the script. Defaults to 0 (a lazy day). */
  defaultSteps?: number;
};

/** Fake step counts per simulated day, for the demo and the simulator (no pedometer). */
export function createSimulatedStepSource(script: SimulatedStepScript): DailyStepSource {
  const originDayStart = startOfLocalDay(script.originDayStartMs);
  return {
    async getStepsForDay(dayStartMs: number) {
      const dayStart = startOfLocalDay(dayStartMs);
      // Round so DST days (23h/25h) still map to whole indices.
      const dayIndex = Math.round((dayStart - originDayStart) / DAY_MS);
      return script.dailySteps[dayIndex] ?? script.defaultSteps ?? 0;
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
