import { describe, expect, it } from '@jest/globals';

import { applyDailySteps, completedDayStartsBetween, createSimulatedStepSource, DAILY_STEP_GOAL } from '../steps';
import { startOfLocalDay } from '../time';
import { classifyDays, deriveWishlingVitals } from '../vitals';
import { atDay, DAY_MS, dayStart, makeWishling, manualCheckIn, stepsOn } from '../__fixtures__/wishling';

describe('applyDailySteps', () => {
  const day2 = dayStart(2);

  it('records a short day without feeding, so it counts as violated', () => {
    const recorded = applyDailySteps(makeWishling(), day2, 9_999);
    expect(recorded.dailySteps).toEqual([stepsOn(2, 9_999)]);
    expect(recorded.checkIns).toEqual([]);
    expect(classifyDays(recorded, atDay(3)).find((day) => day.dayStartMs === day2)?.outcome).toBe('violated');
  });

  it('feeds at exactly 10,000 steps with a steps check-in at noon', () => {
    const fed = applyDailySteps(makeWishling(), day2, DAILY_STEP_GOAL);
    expect(fed.checkIns).toEqual([{ at: atDay(2, 12), source: 'steps', stepCount: 10_000 }]);
    expect(fed.dailySteps).toEqual([stepsOn(2, 10_000)]);
  });

  it('records steps but does not double-feed a day already fed manually', () => {
    const wishling = makeWishling({ checkIns: [manualCheckIn(atDay(2, 8))] });
    const updated = applyDailySteps(wishling, day2, 14_000);
    expect(updated.checkIns).toHaveLength(1);
    expect(updated.dailySteps).toEqual([stepsOn(2, 14_000)]);
  });

  it('is a no-op when applied twice with the same count', () => {
    const once = applyDailySteps(makeWishling(), day2, 12_000);
    expect(applyDailySteps(once, day2, 12_000)).toBe(once);
  });

  it('keeps the larger count when a lower total arrives later', () => {
    const pantomimed = applyDailySteps(makeWishling(), day2, 10_000);
    expect(applyDailySteps(pantomimed, day2, 3_100)).toBe(pantomimed);
  });

  it('never touches a dead Wishling or days before hatching', () => {
    const dead = makeWishling({ diedAt: atDay(1) });
    expect(applyDailySteps(dead, day2, 20_000)).toBe(dead);
    const alive = makeWishling();
    expect(applyDailySteps(alive, dayStart(-1), 20_000)).toBe(alive);
  });

  it('records the hatch day even though it started before hatching', () => {
    expect(applyDailySteps(makeWishling(), dayStart(0), 10_500).checkIns[0]?.at).toBe(atDay(0, 12));
  });

  it('respects a custom goal and explicit time', () => {
    const fed = applyDailySteps(makeWishling(), day2, 5_000, 5_000, atDay(2, 18));
    expect(fed.checkIns[0]).toMatchObject({ at: atDay(2, 18), source: 'steps' });
  });

  it('keeps the pet thriving across days of hitting the goal', () => {
    let wishling = makeWishling();
    for (let day = 0; day < 15; day += 1) wishling = applyDailySteps(wishling, dayStart(day), 10_500);
    expect(deriveWishlingVitals(wishling, atDay(15))).toMatchObject({ lifeState: 'thriving', health: 100 });
  });
});

describe('createSimulatedStepSource', () => {
  const source = createSimulatedStepSource({
    originDayStartMs: atDay(0),
    dailySteps: [11_000, 10_000, 2_500],
    defaultSteps: 300,
  });
  const steps = (day: number) => source.getStepsForDay(dayStart(day), dayStart(day) + DAY_MS);

  it('returns scripted steps per day from the origin', async () => {
    await expect(steps(0)).resolves.toBe(11_000);
    await expect(steps(1)).resolves.toBe(10_000);
    await expect(steps(2)).resolves.toBe(2_500);
  });

  it('falls back to defaultSteps outside the script', async () => {
    await expect(steps(10)).resolves.toBe(300);
  });

  it('accepts a per-day default function', async () => {
    const byDay = createSimulatedStepSource({ originDayStartMs: atDay(0), dailySteps: [], defaultSteps: (dayIndex) => dayIndex * 100 });
    await expect(byDay.getStepsForDay(dayStart(4), dayStart(5))).resolves.toBe(400);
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
    expect(completedDayStartsBetween(atDay(1, 15), atDay(4, 9))).toEqual([dayStart(1), dayStart(2), dayStart(3)]);
  });

  it('is empty within the same day', () => {
    expect(completedDayStartsBetween(atDay(1, 8), atDay(1, 20))).toEqual([]);
  });

  it('uses local midnights', () => {
    expect(completedDayStartsBetween(atDay(0), atDay(1))).toEqual([startOfLocalDay(atDay(0))]);
  });
});
