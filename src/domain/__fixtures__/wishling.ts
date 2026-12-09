import { DAY_MS, HOUR_MS, startOfLocalDay } from '../time';
import type { CheckIn, DailyStepRecord, Wish, Wishling } from '../wishling';

/** Jan 1 2027, 09:00 local: hatch time for test Wishlings. */
export const HATCHED_AT = new Date(2027, 0, 1, 9, 0, 0, 0).getTime();

export const STOP_WISH: Wish = { intent: 'stop', goal: 'doomscrolling after midnight' };

export function atDay(dayOffset: number, hour = 9): number {
  return new Date(2027, 0, 1 + dayOffset, hour, 0, 0, 0).getTime();
}

export function dayStart(dayOffset: number): number {
  return startOfLocalDay(atDay(dayOffset));
}

export function makeWishling(overrides: Partial<Wishling> = {}): Wishling {
  return {
    id: 'test-pip',
    name: 'Pip',
    wish: { intent: 'start', goal: 'walk 10,000 steps a day' },
    species: 'pip',
    createdAt: HATCHED_AT,
    checkIns: [],
    dailySteps: [],
    diedAt: null,
    eulogy: null,
    eulogySource: null,
    ...overrides,
  };
}

export function manualCheckIn(at: number): CheckIn {
  return { at, source: 'manual' };
}

export function slip(at: number): CheckIn {
  return { at, source: 'slip' };
}

export function stepsOn(dayOffset: number, steps: number): DailyStepRecord {
  return { dayStartMs: dayStart(dayOffset), steps };
}

export { DAY_MS, HOUR_MS };
