import { describe, expect, it } from '@jest/globals';

import { createDemoWishling } from '../seed';
import {
  classifyDays,
  deathTimestamp,
  deriveWishlingVitals,
  hasNewlyDied,
  HEALTH_RULES,
  hungerToSceneCondition,
  lifeStateForHealth,
} from '../vitals';
import {
  atDay,
  DAY_MS,
  dayStart,
  HATCHED_AT,
  HOUR_MS,
  makeWishling,
  manualCheckIn,
  slip,
  stepsOn,
  STOP_WISH,
} from '../__fixtures__/wishling';

const vitalsAt = (wishling: ReturnType<typeof makeWishling>, now: number) => deriveWishlingVitals(wishling, now);

describe('life state from health', () => {
  it.each([
    [100, 'thriving'],
    [70, 'thriving'],
    [69, 'hungry'],
    [40, 'hungry'],
    [39, 'starving'],
    [20, 'starving'],
    [19, 'dying'],
    [1, 'dying'],
    [0, 'dead'],
    [-5, 'dead'],
  ] as const)('health %i is %s', (health, expected) => {
    expect(lifeStateForHealth(health)).toBe(expected);
  });
});

describe('a new hatch', () => {
  it('starts at 60 (hungry) with today still open', () => {
    const vitals = vitalsAt(makeWishling(), HATCHED_AT + HOUR_MS);
    expect(vitals).toMatchObject({ health: 60, hunger: 40, lifeState: 'hungry', todayStatus: 'pending', timesFed: 0 });
  });

  it('is rewarded instantly when today is fulfilled', () => {
    const fed = makeWishling({ checkIns: [manualCheckIn(atDay(0, 11))] });
    expect(vitalsAt(fed, atDay(0, 12))).toMatchObject({ health: 75, lifeState: 'thriving', todayStatus: 'fulfilled', timesFed: 1 });
  });
});

describe('judging a start wish (walk 10,000 steps)', () => {
  it('fulfils a day at exactly 10,000 recorded steps', () => {
    const wishling = makeWishling({ dailySteps: [stepsOn(0, 10_000)] });
    expect(classifyDays(wishling, atDay(1))).toEqual([{ dayStartMs: dayStart(0), outcome: 'fulfilled', steps: 10_000 }]);
    expect(vitalsAt(wishling, atDay(1)).health).toBe(75);
  });

  it('violates a finished day at 9,999 recorded steps', () => {
    const wishling = makeWishling({ dailySteps: [stepsOn(0, 9_999)] });
    expect(classifyDays(wishling, atDay(1))).toEqual([{ dayStartMs: dayStart(0), outcome: 'violated', steps: 9_999 }]);
    expect(vitalsAt(wishling, atDay(1)).health).toBe(40);
  });

  it('lets a manual check-in fulfil a short-steps day', () => {
    const wishling = makeWishling({ dailySteps: [stepsOn(0, 3_000)], checkIns: [manualCheckIn(atDay(0, 20))] });
    expect(classifyDays(wishling, atDay(1))[0]?.outcome).toBe('fulfilled');
  });

  it('marks a day with no steps and no check-in as missing, which costs nothing', () => {
    const wishling = makeWishling();
    const days = classifyDays(wishling, atDay(10));
    expect(days).toHaveLength(10);
    expect(days.every((day) => day.outcome === 'missing')).toBe(true);
    expect(vitalsAt(wishling, atDay(10))).toMatchObject({ health: 60, lifeState: 'hungry' });
  });

  it('keeps a short day today pending instead of violated', () => {
    const wishling = makeWishling({ dailySteps: [stepsOn(0, 2_000)] });
    expect(vitalsAt(wishling, atDay(0, 20))).toMatchObject({ health: 60, todayStatus: 'pending' });
    expect(classifyDays(wishling, atDay(0, 20))).toEqual([]);
  });

  it('does not count a slip report as fulfilling a start wish', () => {
    const wishling = makeWishling({ checkIns: [slip(atDay(0, 10))] });
    expect(vitalsAt(wishling, atDay(0, 11)).todayStatus).toBe('pending');
  });

  it('counts several check-ins on one day once', () => {
    const wishling = makeWishling({ checkIns: [manualCheckIn(atDay(0, 10)), manualCheckIn(atDay(0, 14)), manualCheckIn(atDay(0, 20))] });
    expect(vitalsAt(wishling, atDay(1))).toMatchObject({ health: 75, timesFed: 1 });
  });

  it('ignores check-ins before hatching or in the simulated future', () => {
    const wishling = makeWishling({ checkIns: [manualCheckIn(HATCHED_AT - HOUR_MS), manualCheckIn(atDay(3))] });
    expect(vitalsAt(wishling, atDay(1)).timesFed).toBe(0);
  });

  it('caps health at 100', () => {
    const dailySteps = Array.from({ length: 10 }, (_, day) => stepsOn(day, 12_000));
    expect(vitalsAt(makeWishling({ dailySteps }), atDay(10)).health).toBe(HEALTH_RULES.max);
  });

  it('recovers after a violated day', () => {
    const wishling = makeWishling({ dailySteps: [stepsOn(0, 1_000), stepsOn(1, 11_000)] });
    expect(vitalsAt(wishling, atDay(2)).health).toBe(55);
  });
});

describe('judging a stop wish', () => {
  it('fulfils every finished day without a slip', () => {
    const wishling = makeWishling({ wish: STOP_WISH });
    expect(classifyDays(wishling, atDay(3)).map((day) => day.outcome)).toEqual(['fulfilled', 'fulfilled', 'fulfilled']);
    expect(vitalsAt(wishling, atDay(3)).health).toBe(100);
  });

  it('keeps today pending until a slip violates it instantly', () => {
    const clean = makeWishling({ wish: STOP_WISH });
    expect(vitalsAt(clean, atDay(0, 20)).todayStatus).toBe('pending');
    const slipped = makeWishling({ wish: STOP_WISH, checkIns: [slip(atDay(0, 21))] });
    expect(vitalsAt(slipped, atDay(0, 22))).toMatchObject({ health: 40, todayStatus: 'violated' });
  });

  it('dies the moment a slip takes health to zero', () => {
    const slips = [0, 1, 2].map((day) => slip(atDay(day, 23)));
    const wishling = makeWishling({ wish: STOP_WISH, checkIns: slips });
    // 60 → 40 → 20, then 0 at the third slip.
    expect(vitalsAt(wishling, atDay(2, 22)).lifeState).toBe('starving');
    expect(vitalsAt(wishling, atDay(2, 23)).lifeState).toBe('dead');
    expect(deathTimestamp(wishling, atDay(2, 23))).toBe(atDay(2, 23));
  });
});

describe('death', () => {
  const doomed = makeWishling({ dailySteps: [0, 1, 2].map((day) => stepsOn(day, 2_500)) });

  it('dies at the end of the day that takes health to 0', () => {
    // 60 → 40 → 20 → 0 at the end of day 2.
    expect(vitalsAt(doomed, atDay(2, 23)).lifeState).toBe('starving');
    expect(vitalsAt(doomed, atDay(3)).lifeState).toBe('dead');
    expect(deathTimestamp(doomed, atDay(9))).toBe(dayStart(3));
    expect(deathTimestamp(doomed, atDay(2, 23))).toBeNull();
  });

  it('freezes stats at the moment of death, even when observed later', () => {
    const vitals = vitalsAt(doomed, atDay(9));
    expect(vitals).toMatchObject({ health: 0, hunger: 100, lifeState: 'dead' });
    expect(vitals.ageDays).toBeCloseTo((dayStart(3) - HATCHED_AT) / DAY_MS, 6);
    expect(classifyDays(doomed, atDay(9))).toHaveLength(3);
  });

  it('flags a newly derived death until diedAt is stamped', () => {
    expect(hasNewlyDied(doomed, vitalsAt(doomed, atDay(4)))).toBe(true);
    const stamped = { ...doomed, diedAt: dayStart(3) };
    expect(hasNewlyDied(stamped, vitalsAt(stamped, atDay(4)))).toBe(false);
  });

  it('is permanent once diedAt is stamped', () => {
    const revived = makeWishling({ diedAt: atDay(1), checkIns: [manualCheckIn(atDay(5)), manualCheckIn(atDay(6))] });
    expect(vitalsAt(revived, atDay(7))).toMatchObject({ health: 0, lifeState: 'dead', timesFed: 0 });
    expect(vitalsAt(revived, atDay(7)).ageDays).toBeCloseTo((atDay(1) - HATCHED_AT) / DAY_MS, 6);
  });
});

describe('streaks and times fed', () => {
  it('counts fulfilled days and breaks streaks on violated and missing days', () => {
    const wishling = makeWishling({
      dailySteps: [stepsOn(0, 11_000), stepsOn(1, 11_000), stepsOn(2, 3_000), stepsOn(3, 10_500)],
      checkIns: [manualCheckIn(atDay(5, 10)), manualCheckIn(atDay(6, 10)), manualCheckIn(atDay(7, 10))],
    });
    // Days: F F V F M F F F
    const vitals = vitalsAt(wishling, atDay(8));
    expect(vitals.timesFed).toBe(6);
    expect(vitals.longestStreakDays).toBe(3);
  });

  it('is zero when never fed', () => {
    expect(vitalsAt(makeWishling(), atDay(4))).toMatchObject({ timesFed: 0, longestStreakDays: 0 });
  });

  it('measures days since the last fulfilled day ended', () => {
    const wishling = makeWishling({ dailySteps: [stepsOn(0, 12_000)] });
    expect(vitalsAt(wishling, atDay(2, 12)).daysSinceFed).toBeCloseTo(1.5, 6);
    expect(vitalsAt(makeWishling({ checkIns: [manualCheckIn(atDay(0, 10))] }), atDay(0, 11)).daysSinceFed).toBe(0);
  });
});

describe('life stages from age', () => {
  it.each([
    [0, 'egg'],
    [1, 'baby'],
    [14, 'adult'],
    [60, 'elder'],
  ] as const)('day %i is %s', (days, stage) => {
    const fedDaily = Array.from({ length: days }, (_, day) => stepsOn(day, 11_000));
    expect(vitalsAt(makeWishling({ dailySteps: fedDaily }), HATCHED_AT + days * DAY_MS).stage).toBe(stage);
  });
});

describe('scene condition', () => {
  it('maps health to 0..1 hunger and death', () => {
    expect(hungerToSceneCondition(vitalsAt(makeWishling(), HATCHED_AT))).toEqual({ hunger: 0.4, isDead: false });
    const dead = makeWishling({ diedAt: atDay(1) });
    expect(hungerToSceneCondition(vitalsAt(dead, atDay(2)))).toEqual({ hunger: 1, isDead: true });
  });
});

describe('demo seed', () => {
  it('starts thriving at full health with a 5-day streak and today open', () => {
    const now = atDay(10, 10);
    expect(vitalsAt(createDemoWishling(now), now)).toMatchObject({
      health: 100,
      lifeState: 'thriving',
      todayStatus: 'pending',
      timesFed: 5,
      longestStreakDays: 5,
    });
  });
});
