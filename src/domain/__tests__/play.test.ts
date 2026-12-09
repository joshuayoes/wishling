import { describe, expect, it } from '@jest/globals';

import { PLAY_RULES, playBonusForDay, withPlayRecorded } from '../play';
import { classifyDays, deathTimestamp, deriveWishlingVitals } from '../vitals';
import type { PlayKind, Wishling } from '../wishling';
import { atDay, dayStart, makeWishling, manualCheckIn, slip, stepsOn, STOP_WISH } from '../__fixtures__/wishling';

function played(wishling: Wishling, dayOffset: number, kinds: Array<PlayKind>): Wishling {
  return kinds.reduce((current, kind) => withPlayRecorded(current, dayStart(dayOffset), kind), wishling);
}

const ALL_KINDS: Array<PlayKind> = ['pet', 'fetch', 'apple', 'swing'];

describe('play bonus per day', () => {
  it('is +2 per distinct kind of play', () => {
    expect(playBonusForDay(played(makeWishling(), 0, ['pet']), dayStart(0))).toBe(2);
    expect(playBonusForDay(played(makeWishling(), 0, ['pet', 'fetch']), dayStart(0))).toBe(4);
  });

  it('counts the same kind once a day', () => {
    const wishling = played(makeWishling(), 0, ['pet', 'pet', 'pet']);
    expect(playBonusForDay(wishling, dayStart(0))).toBe(2);
    expect(withPlayRecorded(wishling, dayStart(0), 'pet')).toBe(wishling);
  });

  it('caps at +6 a day', () => {
    expect(playBonusForDay(played(makeWishling(), 0, ALL_KINDS), dayStart(0))).toBe(PLAY_RULES.dailyCap);
  });

  it('keeps days separate', () => {
    const wishling = played(played(makeWishling(), 0, ['pet']), 1, ['pet', 'swing']);
    expect(playBonusForDay(wishling, dayStart(0))).toBe(2);
    expect(playBonusForDay(wishling, dayStart(1))).toBe(4);
  });
});

describe('play in the health ledger', () => {
  it('lifts health today', () => {
    const wishling = played(makeWishling(), 0, ['pet']);
    expect(deriveWishlingVitals(wishling, atDay(0, 12)).health).toBe(62);
  });

  it('stacks on top of a fulfilled today, then is gone at midnight', () => {
    const wishling = played(makeWishling({ checkIns: [manualCheckIn(atDay(0, 11))] }), 0, ['pet', 'apple']);
    expect(deriveWishlingVitals(wishling, atDay(0, 12)).health).toBe(79);
    expect(deriveWishlingVitals(wishling, atDay(1, 12)).health).toBe(75);
  });

  it('never changes the judged days', () => {
    const violated = played(makeWishling({ dailySteps: [stepsOn(0, 3_000)] }), 0, ALL_KINDS);
    expect(deriveWishlingVitals(violated, atDay(0, 12)).health).toBe(66);
    expect(deriveWishlingVitals(violated, atDay(1, 12)).health).toBe(40);
    expect(classifyDays(violated, atDay(1, 12))).toEqual(classifyDays(makeWishling({ dailySteps: [stepsOn(0, 3_000)] }), atDay(1, 12)));
  });

  it('never goes above 100', () => {
    const fedEveryDay = makeWishling({ checkIns: [0, 1, 2, 3].map((day) => manualCheckIn(atDay(day, 10))) });
    const wishling = played(fedEveryDay, 3, ALL_KINDS);
    expect(deriveWishlingVitals(wishling, atDay(3, 12)).health).toBe(100);
  });

  it('is spoiled by a stop-wish slip', () => {
    const wishling = played(makeWishling({ wish: STOP_WISH, checkIns: [slip(atDay(0, 11))] }), 0, ALL_KINDS);
    expect(deriveWishlingVitals(wishling, atDay(0, 12)).health).toBe(40);
  });

  it('never revives the dead', () => {
    const dead = makeWishling({ dailySteps: [0, 1, 2].map((day) => stepsOn(day, 1_000)), diedAt: dayStart(3) });
    expect(deriveWishlingVitals(played(dead, 3, ALL_KINDS), atDay(3, 12)).health).toBe(0);
  });
});

/**
 * The stage demo: hatch (60) → pantomime walk (75) → ⏩ ×5, the skipped days backfilled short.
 * Play must not move death past the 5th skip, even if the presenter plays at every chance.
 */
describe('the demo arc with play', () => {
  /** `skips` days after hatching. Day 0 walked to the goal; finished days 1..skips-1 came in short. */
  function demoAfterSkips(skips: number, playEveryDay: boolean): Wishling {
    const shortDays = Array.from({ length: Math.max(0, skips - 1) }, (_, index) => stepsOn(index + 1, 2_400));
    let wishling = makeWishling({ dailySteps: [stepsOn(0, 10_000), ...shortDays] });
    if (playEveryDay) for (let day = 0; day <= skips; day++) wishling = played(wishling, day, ALL_KINDS);
    return wishling;
  }
  const vitalsAfter = (skips: number, playEveryDay: boolean) =>
    deriveWishlingVitals(demoAfterSkips(skips, playEveryDay), atDay(skips, 12));

  it('without play: 75 → 75 → 55 → 35 → 15 → dead', () => {
    expect([0, 1, 2, 3, 4].map((skips) => vitalsAfter(skips, false).health)).toEqual([75, 75, 55, 35, 15]);
    expect(vitalsAfter(4, false).lifeState).toBe('dying');
    expect(vitalsAfter(5, false).lifeState).toBe('dead');
  });

  it('with play every day: only today is lifted, and death still lands on skip 5', () => {
    // Worst case: the scene stops play below health 40, so the real lifts at skips 3 and 4 are 0.
    expect([0, 1, 2].map((skips) => vitalsAfter(skips, true).health)).toEqual([81, 81, 61]);
    expect(vitalsAfter(4, true).health).toBeLessThan(PLAY_RULES.minHealthToPlay);
    expect(vitalsAfter(5, true).lifeState).toBe('dead');
    expect(deathTimestamp(demoAfterSkips(5, true), atDay(5, 12))).toBe(deathTimestamp(demoAfterSkips(5, false), atDay(5, 12)));
  });
});
