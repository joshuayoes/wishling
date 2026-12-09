import { describe, expect, it } from '@jest/globals';

import { createDemoWishling } from '../seed';
import {
  deathTimestamp,
  deriveWishlingVitals,
  hasNewlyDied,
  hungerToSceneCondition,
} from '../vitals';
import { atDay, DAY_MS, HATCHED_AT, HOUR_MS, makeWishling, manualCheckIn } from '../__fixtures__/wishling';

const MINUTE_MS = 60 * 1000;

describe('life state thresholds (days unfed)', () => {
  const lastFed = HATCHED_AT;
  const stateAfter = (ms: number) => deriveWishlingVitals(makeWishling(), lastFed + ms).lifeState;

  it.each([
    [0, 'thriving'],
    [2 * DAY_MS - MINUTE_MS, 'thriving'],
    [2 * DAY_MS, 'hungry'],
    [4 * DAY_MS - MINUTE_MS, 'hungry'],
    [4 * DAY_MS, 'starving'],
    [7 * DAY_MS - MINUTE_MS, 'starving'],
    [7 * DAY_MS, 'dying'],
    [10 * DAY_MS - MINUTE_MS, 'dying'],
    [10 * DAY_MS, 'dead'],
    [30 * DAY_MS, 'dead'],
  ])('after %i ms unfed is %s', (elapsedMs, expected) => {
    expect(stateAfter(elapsedMs)).toBe(expected);
  });

  it('dies at exactly 10 days after the last feeding, not before', () => {
    const fedAt = atDay(3, 18);
    const wishling = makeWishling({ checkIns: [manualCheckIn(fedAt)] });
    expect(deriveWishlingVitals(wishling, fedAt + 10 * DAY_MS - 1).lifeState).toBe('dying');
    expect(deriveWishlingVitals(wishling, fedAt + 10 * DAY_MS).lifeState).toBe('dead');
  });

  it('hatching counts as a feeding so a new egg is thriving', () => {
    expect(deriveWishlingVitals(makeWishling(), HATCHED_AT + HOUR_MS).lifeState).toBe('thriving');
  });
});

describe('hunger', () => {
  it('is continuous from 0 to 100 over 10 days and 100 when dead', () => {
    const wishling = makeWishling();
    expect(deriveWishlingVitals(wishling, HATCHED_AT).hunger).toBe(0);
    expect(deriveWishlingVitals(wishling, HATCHED_AT + 5 * DAY_MS).hunger).toBeCloseTo(50);
    expect(deriveWishlingVitals(wishling, HATCHED_AT + 12 * DAY_MS).hunger).toBe(100);
  });

  it('resets when fed', () => {
    const fedAt = HATCHED_AT + 6 * DAY_MS;
    const wishling = makeWishling({ checkIns: [manualCheckIn(fedAt)] });
    const vitals = deriveWishlingVitals(wishling, fedAt + HOUR_MS);
    expect(vitals.lifeState).toBe('thriving');
    expect(vitals.hunger).toBeLessThan(1);
  });

  it('maps to a 0..1 scene condition', () => {
    const halfway = deriveWishlingVitals(makeWishling(), HATCHED_AT + 5 * DAY_MS);
    expect(hungerToSceneCondition(halfway)).toEqual({ hunger: expect.closeTo(0.5, 5), isDead: false });
    const dead = deriveWishlingVitals(makeWishling(), HATCHED_AT + 11 * DAY_MS);
    expect(hungerToSceneCondition(dead)).toEqual({ hunger: 1, isDead: true });
  });
});

describe('one feeding per day', () => {
  it('counts several check-ins on the same day as one feeding', () => {
    const wishling = makeWishling({
      checkIns: [manualCheckIn(atDay(1, 8)), manualCheckIn(atDay(1, 12)), { at: atDay(1, 20), source: 'steps', stepCount: 10_500 }],
    });
    expect(deriveWishlingVitals(wishling, atDay(2)).timesFed).toBe(1);
  });

  it('still uses the latest same-day check-in as last fed', () => {
    const wishling = makeWishling({ checkIns: [manualCheckIn(atDay(1, 8)), manualCheckIn(atDay(1, 20))] });
    expect(deriveWishlingVitals(wishling, atDay(1, 20) + 10 * DAY_MS - 1).lifeState).toBe('dying');
  });

  it('ignores check-ins in the simulated future', () => {
    const wishling = makeWishling({ checkIns: [manualCheckIn(atDay(5))] });
    const vitals = deriveWishlingVitals(wishling, atDay(3));
    expect(vitals.timesFed).toBe(0);
    expect(vitals.daysSinceFed).toBeCloseTo(3);
  });
});

describe('death is permanent', () => {
  it('stays dead after a later check-in once diedAt is stamped', () => {
    const diedAt = HATCHED_AT + 10 * DAY_MS;
    const wishling = makeWishling({ diedAt, checkIns: [manualCheckIn(diedAt + DAY_MS)] });
    const vitals = deriveWishlingVitals(wishling, diedAt + 2 * DAY_MS);
    expect(vitals.lifeState).toBe('dead');
    expect(vitals.timesFed).toBe(0);
  });

  it('freezes age at the moment of death', () => {
    const diedAt = HATCHED_AT + 10 * DAY_MS;
    const vitals = deriveWishlingVitals(makeWishling({ diedAt }), diedAt + 30 * DAY_MS);
    expect(vitals.ageDays).toBeCloseTo(10);
  });

  it('flags a newly derived death until diedAt is stamped', () => {
    const wishling = makeWishling();
    const now = HATCHED_AT + 15 * DAY_MS;
    expect(hasNewlyDied(wishling, deriveWishlingVitals(wishling, now))).toBe(true);
    const stamped = { ...wishling, diedAt: deathTimestamp(wishling, now) };
    expect(hasNewlyDied(stamped, deriveWishlingVitals(stamped, now))).toBe(false);
  });

  it('stamps death at last feeding + 10 days even after a long skip', () => {
    const fedAt = atDay(2, 18);
    const wishling = makeWishling({ checkIns: [manualCheckIn(fedAt)] });
    expect(deathTimestamp(wishling, fedAt + 40 * DAY_MS)).toBe(fedAt + 10 * DAY_MS);
  });
});

describe('life stages from age', () => {
  // Keep it fed daily so it survives long enough to age.
  const dailyFed = (days: number) =>
    makeWishling({ checkIns: Array.from({ length: days }, (_, day) => manualCheckIn(atDay(day, 10))) });

  it.each([
    [0.5, 'egg'],
    [1, 'baby'],
    [13.9, 'baby'],
    [14, 'adult'],
    [59.9, 'adult'],
    [60, 'elder'],
  ])('at %f days old is %s', (ageDays, expected) => {
    const now = HATCHED_AT + ageDays * DAY_MS;
    expect(deriveWishlingVitals(dailyFed(61), now).stage).toBe(expected);
  });
});

describe('streaks', () => {
  it('finds the longest run of consecutive fed days', () => {
    const fedDays = [0, 1, 2, 4, 5, 6, 7, 9];
    const wishling = makeWishling({ checkIns: fedDays.map((day) => manualCheckIn(atDay(day, 12))) });
    const vitals = deriveWishlingVitals(wishling, atDay(10));
    expect(vitals.longestStreakDays).toBe(4);
    expect(vitals.timesFed).toBe(8);
  });

  it('is zero when never fed', () => {
    expect(deriveWishlingVitals(makeWishling(), atDay(3)).longestStreakDays).toBe(0);
  });
});

describe('demo seed', () => {
  it('starts thriving with a 5-day streak', () => {
    const now = atDay(20, 10);
    const vitals = deriveWishlingVitals(createDemoWishling(now), now);
    expect(vitals.lifeState).toBe('thriving');
    expect(vitals.timesFed).toBe(5);
    expect(vitals.longestStreakDays).toBe(5);
    expect(vitals.stage).toBe('baby');
  });
});
