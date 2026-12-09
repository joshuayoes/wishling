import { describe, expect, it } from '@jest/globals';

import { applyDailySteps, createSimulatedStepSource } from '../steps';
import { createDemoStepScript, demoShortfallSteps, stepProgress, syncStepsBetween } from '../stepSync';

import { deriveWishlingVitals } from '../vitals';
import type { Wishling } from '../wishling';
import { atDay, DAY_MS, dayStart, HATCHED_AT, makeWishling, manualCheckIn } from '../__fixtures__/wishling';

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

describe('demo step script', () => {
  it('gives every day a believable, deterministic short count', async () => {
    const source = createSimulatedStepSource(createDemoStepScript(HATCHED_AT));
    for (let day = 0; day < 30; day += 1) {
      const steps = await source.getStepsForDay(dayStart(day), dayStart(day + 1));
      expect(steps).toBeGreaterThanOrEqual(2_000);
      expect(steps).toBeLessThan(4_000);
      expect(steps).toBe(demoShortfallSteps(day));
    }
  });
});

describe('syncStepsBetween', () => {
  const source = createSimulatedStepSource({ originDayStartMs: HATCHED_AT, dailySteps: [10_820, 11_450, 4_210, 0] });

  it('records every finished day and feeds only the ones that hit the goal', async () => {
    const synced = await syncStepsBetween(makeWishling(), atDay(0), atDay(5), source);
    // Days 0–1 hit the goal; days 2–4 fall short; day 5 hasn't finished.
    expect(synced.checkIns.map((checkIn) => checkIn.at)).toEqual([atDay(0, 12), atDay(1, 12)]);
    expect(synced.dailySteps.map((record) => record.dayStartMs)).toEqual([0, 1, 2, 3, 4].map(dayStart));
  });

  it('does not double-feed a day already fed by a manual check-in', async () => {
    const fedManually = makeWishling({ checkIns: [manualCheckIn(atDay(1, 8))] });
    const synced = await syncStepsBetween(fedManually, atDay(0), atDay(2), source);
    expect(synced.checkIns.filter((checkIn) => checkIn.at >= dayStart(1) && checkIn.at < dayStart(2))).toHaveLength(1);
    expect(deriveWishlingVitals(synced, atDay(2)).timesFed).toBe(2);
  });

  it('is a no-op within the same day', async () => {
    const wishling = makeWishling();
    expect(await syncStepsBetween(wishling, atDay(0, 9), atDay(0, 22), source)).toBe(wishling);
  });
});

describe('the demo arc: hatch, pantomime 10k steps, then skip days', () => {
  /** One "Skip a day" tap: advance the clock a day and backfill the day that just ended. */
  async function skipDay(wishling: Wishling, now: number): Promise<{ wishling: Wishling; now: number }> {
    const next = now + DAY_MS; // January: no DST in the way
    const source = createSimulatedStepSource(createDemoStepScript(wishling.createdAt));
    return { wishling: await syncStepsBetween(wishling, now, next, source), now: next };
  }

  it('declines one state per skip and dies on the fifth', async () => {
    let now = atDay(0, 10);
    // On stage: the walk is pantomimed and today's steps jump to 10,000.
    let wishling = applyDailySteps(makeWishling({ createdAt: atDay(0, 9) }), dayStart(0), 10_000);
    const states: Array<[number, string]> = [[deriveWishlingVitals(wishling, now).health, deriveWishlingVitals(wishling, now).lifeState]];

    for (let skip = 1; skip <= 5; skip += 1) {
      ({ wishling, now } = await skipDay(wishling, now));
      const vitals = deriveWishlingVitals(wishling, now);
      states.push([vitals.health, vitals.lifeState]);
    }

    expect(states).toEqual([
      [75, 'thriving'], // hatched and walked today
      [75, 'thriving'], // skip 1: hatch day closes fulfilled; the new day is still open
      [55, 'hungry'], // skip 2: day 1 fell short (violated)
      [35, 'starving'], // skip 3
      [15, 'dying'], // skip 4
      [0, 'dead'], // skip 5
    ]);
  });
});
