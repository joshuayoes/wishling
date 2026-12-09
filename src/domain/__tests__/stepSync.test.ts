import { describe, expect, it } from '@jest/globals';

import { createSimulatedStepSource } from '../steps';
import { createDemoStepScript, DEMO_DAILY_STEPS, stepProgress, syncStepsBetween } from '../stepSync';
import { startOfLocalDay } from '../time';
import { deriveWishlingVitals } from '../vitals';
import { atDay, HATCHED_AT, makeWishling, manualCheckIn } from '../__fixtures__/wishling';

describe('stepProgress', () => {
  it('reports progress below the goal', () => {
    expect(stepProgress(2_500)).toEqual({ steps: 2_500, goal: 10_000, fraction: 0.25, remaining: 7_500, metGoal: false });
  });

  it('meets the goal at exactly 10,000 but not 9,999', () => {
    expect(stepProgress(9_999).metGoal).toBe(false);
    expect(stepProgress(10_000).metGoal).toBe(true);
    expect(stepProgress(10_000).remaining).toBe(0);
  });

  it('clamps the fraction and floors odd input', () => {
    expect(stepProgress(25_000).fraction).toBe(1);
    expect(stepProgress(-40).steps).toBe(0);
    expect(stepProgress(1_234.9).steps).toBe(1_234);
  });
});

describe('createDemoStepScript', () => {
  it('starts on the hatch day and goes quiet after the script', async () => {
    const source = createSimulatedStepSource(createDemoStepScript(HATCHED_AT));
    expect(await source.getStepsForDay(startOfLocalDay(atDay(0)), 0)).toBe(DEMO_DAILY_STEPS[0]);
    expect(await source.getStepsForDay(startOfLocalDay(atDay(3)), 0)).toBe(DEMO_DAILY_STEPS[3]);
    expect(await source.getStepsForDay(startOfLocalDay(atDay(9)), 0)).toBe(0);
  });
});

describe('syncStepsBetween', () => {
  const source = createSimulatedStepSource(createDemoStepScript(HATCHED_AT));

  it('feeds each completed day that hit the goal and skips the short ones', async () => {
    const synced = await syncStepsBetween(makeWishling(), atDay(0), atDay(5), source);
    const stepDays = synced.checkIns.map((checkIn) => startOfLocalDay(checkIn.at));
    // Days 0–2 hit the goal; day 3 (4,210) and day 4 (0) don't; day 5 hasn't finished.
    expect(stepDays).toEqual([0, 1, 2].map((day) => startOfLocalDay(atDay(day))));
    expect(synced.checkIns.every((checkIn) => checkIn.source === 'steps')).toBe(true);
  });

  it('does not double-feed a day already fed by a manual check-in', async () => {
    const fedManually = makeWishling({ checkIns: [manualCheckIn(atDay(1, 8))] });
    const synced = await syncStepsBetween(fedManually, atDay(0), atDay(3), source);
    expect(synced.checkIns.filter((checkIn) => startOfLocalDay(checkIn.at) === startOfLocalDay(atDay(1)))).toHaveLength(1);
    expect(deriveWishlingVitals(synced, atDay(3)).timesFed).toBe(3);
  });

  it('is a no-op within the same day', async () => {
    const wishling = makeWishling();
    expect(await syncStepsBetween(wishling, atDay(0, 9), atDay(0, 22), source)).toBe(wishling);
  });
});
