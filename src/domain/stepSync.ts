import {
  applyDailySteps,
  completedDayStartsBetween,
  DAILY_STEP_GOAL,
  type DailyStepSource,
  type SimulatedStepScript,
} from './steps';
import { addLocalDays, startOfLocalDay } from './time';
import type { Wishling } from './wishling';

/** Where daily steps come from, chosen on the Connect screen. */
export type StepMode = 'pedometer' | 'demo';

export type StepProgress = {
  steps: number;
  goal: number;
  /** 0..1, clamped. */
  fraction: number;
  remaining: number;
  metGoal: boolean;
};

export function stepProgress(steps: number, goal: number = DAILY_STEP_GOAL): StepProgress {
  const safeSteps = Math.max(0, Math.floor(steps));
  return {
    steps: safeSteps,
    goal,
    fraction: goal > 0 ? Math.min(1, safeSteps / goal) : 1,
    remaining: Math.max(0, goal - safeSteps),
    metGoal: safeSteps >= goal,
  };
}

/**
 * Demo / simulator steps ("Life Gets In The Way"). Nothing is scripted to hit the goal: on stage the
 * goal is reached by the pantomimed walk, and every day after that falls short.
 * Index 0 is the hatch day.
 */
export const DEMO_DAILY_STEPS: Array<number> = [];

/** A believable short day (2,000–3,999 steps), deterministic per day so replays match. */
export function demoShortfallSteps(dayIndex: number): number {
  return 2_000 + ((Math.abs(dayIndex) * 1_237 + 412) % 2_000);
}

export function createDemoStepScript(createdAt: number): SimulatedStepScript {
  return { originDayStartMs: startOfLocalDay(createdAt), dailySteps: DEMO_DAILY_STEPS, defaultSteps: demoShortfallSteps };
}

/**
 * Backfills step records for every whole day that finished between `fromMs` and `toMs`
 * (e.g. after a time-skip): short days become "violated", goal days are fed once.
 */
export async function syncStepsBetween(
  wishling: Wishling,
  fromMs: number,
  toMs: number,
  source: DailyStepSource,
  goal: number = DAILY_STEP_GOAL
): Promise<Wishling> {
  let updated = wishling;
  for (const dayStart of completedDayStartsBetween(fromMs, toMs)) {
    const steps = await source.getStepsForDay(dayStart, addLocalDays(dayStart, 1));
    updated = applyDailySteps(updated, dayStart, steps, goal);
  }
  return updated;
}
