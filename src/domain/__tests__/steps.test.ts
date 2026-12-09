import { describe, expect, it } from '@jest/globals';

import { applyDailySteps, completedDayStartsBetween, createSimulatedStepSource, DAILY_STEP_GOAL } from '../steps';
import { startOfLocalDay } from '../time';
import { deriveWishlingVitals } from '../vitals';
import { atDay, DAY_MS, makeWishling, manualCheckIn } from '../__fixtures__/wishling';

describe('applyDailySteps', () => {
  const dayStart = startOfLocalDay(atDay(2));

  it('does nothing at 9,999 steps', () => {
    const wishling = makeWishling();
    expect(applyDailySteps(wishling, dayStart, 9_999)).toBe(wishling);
  });

  it('feeds at exactly 10,000 steps with a steps check-in at noon', () => {
    const fed = applyDailySteps(makeWishling(), dayStart, DAILY_STEP_GOAL);
    expect(fed.checkIns).toEqual([{ at: atDay(2, 12), source: 'steps', stepCount: 10_000 }]);
  });

  it('does not double-feed a day already fed manually', () => {
    const wishling = makeWishling({ checkIns: [manualCheckIn(atDay(2, 8))] });
    expect(applyDailySteps(wishling, dayStart, 14_000)).toBe(wishling);
  });

  it('does not double-feed when applied twice for the same day', () => {
    const once = applyDailySteps(makeWishling(), dayStart, 12_000);
    expect(applyDailySteps(once, dayStart, 12_000)).toBe(once);
  });

  it('never feeds a dead Wishling', () => {
    const dead = makeWishling({ diedAt: atDay(1) });
    expect(applyDailySteps(dead, dayStart, 20_000)).toBe(dead);
  });

  it('respects a custom goal and explicit time', () => {
    const fed = applyDailySteps(makeWishling(), dayStart, 5_000, 5_000, atDay(2, 18));
    expect(fed.checkIns[0]).toMatchObject({ at: atDay(2, 18), source: 'steps' });
  });

  it('keeps the pet alive across days of hitting the goal', () => {
    let wishling = makeWishling();
    for (let day = 0; day < 15; day += 1) wishling = applyDailySteps(wishling, startOfLocalDay(atDay(day)), 10_500);
    expect(deriveWishlingVitals(wishling, atDay(15)).lifeState).toBe('thriving');
  });
});

describe('createSimulatedStepSource', () => {
  const source = createSimulatedStepSource({
    originDayStartMs: atDay(0),
    dailySteps: [11_000, 10_000, 2_500],
    defaultSteps: 300,
  });
  const steps = (day: number) => source.getStepsForDay(startOfLocalDay(atDay(day)), startOfLocalDay(atDay(day)) + DAY_MS);

  it('returns scripted steps per day from the origin', async () => {
    await expect(steps(0)).resolves.toBe(11_000);
    await expect(steps(1)).resolves.toBe(10_000);
    await expect(steps(2)).resolves.toBe(2_500);
  });

  it('falls back to defaultSteps outside the script', async () => {
    await expect(steps(10)).resolves.toBe(300);
  });

  it('accepts any time within the day', async () => {
    await expect(source.getStepsForDay(atDay(1, 23), atDay(2, 0))).resolves.toBe(10_000);
  });

  it('defaults to 0 steps when no default is given', async () => {
    const lazy = createSimulatedStepSource({ originDayStartMs: atDay(0), dailySteps: [] });
    await expect(lazy.getStepsForDay(atDay(0), atDay(1))).resolves.toBe(0);
  });
});

describe('completedDayStartsBetween', () => {
  it('lists every whole day skipped, excluding today', () => {
    expect(completedDayStartsBetween(atDay(1, 15), atDay(4, 9))).toEqual([
      startOfLocalDay(atDay(1)),
      startOfLocalDay(atDay(2)),
      startOfLocalDay(atDay(3)),
    ]);
  });

  it('is empty within the same day', () => {
    expect(completedDayStartsBetween(atDay(1, 8), atDay(1, 20))).toEqual([]);
  });
});
