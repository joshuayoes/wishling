import { describe, expect, it } from '@jest/globals';

import { atDay, HATCHED_AT, makeWishling } from '../__fixtures__/wishling';
import {
  buildObituaryFacts,
  causeOfDeathFor,
  nameHash,
  obituaryPrompt,
  templateObituary,
  templateObituaryText,
  type ObituaryFacts,
} from '../obituary';
import type { ClassifiedDay } from '../wishling';

const days: Array<ClassifiedDay> = [
  { dayStartMs: atDay(0, 0), outcome: 'fulfilled', steps: 10_400 },
  { dayStartMs: atDay(1, 0), outcome: 'fulfilled', steps: 11_000 },
  { dayStartMs: atDay(2, 0), outcome: 'violated', steps: 3_000 },
  { dayStartMs: atDay(3, 0), outcome: 'missing' },
];

function factsFor(name: string, overrides: Partial<ObituaryFacts> = {}): ObituaryFacts {
  return {
    ...buildObituaryFacts({
      wishling: makeWishling({ name }),
      vitals: { timesFed: 2, longestStreakDays: 2, ageDays: 12.4 },
      days,
      diedAt: atDay(12),
    }),
    ...overrides,
  };
}

describe('buildObituaryFacts', () => {
  it('counts kept and broken days, rounds age, and phrases the wish', () => {
    const facts = factsFor('Pip');
    expect(facts).toMatchObject({
      name: 'Pip',
      speciesTitle: 'Wishling',
      wishText: 'walk 10,000 steps a day',
      bornAt: HATCHED_AT,
      diedAt: atDay(12),
      daysLived: 12,
      daysKept: 2,
      daysBroken: 1,
      bestStreakDays: 2,
      causeOfDeath: 'a sedentary week',
    });
  });

  it('uses a species title when given and never lives less than a day', () => {
    const facts = buildObituaryFacts({
      wishling: makeWishling(),
      vitals: { timesFed: 0, longestStreakDays: 0, ageDays: 0.2 },
      days: [],
      diedAt: HATCHED_AT,
      speciesTitle: 'Trail Sprout',
    });
    expect(facts.speciesTitle).toBe('Trail Sprout');
    expect(facts.daysLived).toBe(1);
  });
});

describe('causeOfDeathFor', () => {
  it.each([
    [{ intent: 'start', goal: 'walk 10,000 steps a day' }, 'a sedentary week'],
    [{ intent: 'start', goal: 'go to bed by 11' }, 'chronic late nights'],
    [{ intent: 'start', goal: 'read 20 pages' }, 'an unopened stack of books'],
    [{ intent: 'stop', goal: 'doomscrolling' }, 'one scroll too many'],
    [{ intent: 'start', goal: 'call my mom' }, 'a long run of "tomorrow, for sure"'],
    [{ intent: 'stop', goal: 'biting my nails' }, 'one too many slips'],
  ] as const)('%j → %s', (wish, cause) => {
    expect(causeOfDeathFor({ wish: { ...wish } })).toBe(cause);
  });
});

describe('templateObituary', () => {
  it('is deterministic per name', () => {
    expect(templateObituary(factsFor('Clover'))).toEqual(templateObituary(factsFor('Clover')));
  });

  it('varies across names', () => {
    const headlines = new Set(['Pip', 'Clover', 'Biscuit', 'Moss', 'Juniper', 'Fig'].map((name) => templateObituary(factsFor(name)).headline));
    expect(headlines.size).toBeGreaterThan(1);
  });

  it('names the pet, the wish, a yard prop and a service', () => {
    const obituary = templateObituary(factsFor('Clover'));
    const text = templateObituaryText(obituary);
    expect(obituary.headline.length).toBeGreaterThan(0);
    expect(obituary.body).toHaveLength(3);
    expect(text).toContain('Clover');
    expect(text).toContain('walk 10,000 steps a day');
    expect(obituary.survivedBy).toMatch(/^Clover is survived by .*(tire swing|squirrel|apple tree|watering can)/);
    expect(obituary.service.length).toBeGreaterThan(0);
  });

  it('never prints "0 times" or "streak of 0 days"', () => {
    for (const name of ['Pip', 'Clover', 'Biscuit', 'Moss', 'Juniper', 'Fig']) {
      const text = templateObituaryText(templateObituary(factsFor(name, { daysKept: 0, bestStreakDays: 0 })));
      expect(text).not.toMatch(/\b0 (times|days)\b/);
    }
  });

  it('pluralizes single days correctly', () => {
    const text = templateObituaryText(templateObituary(factsFor('Pip', { daysLived: 1, daysKept: 1, bestStreakDays: 1 })));
    expect(text).not.toMatch(/\b1 days\b|\b1 times\b/);
  });
});

describe('obituaryPrompt', () => {
  it('includes every fact the model needs', () => {
    const prompt = obituaryPrompt(factsFor('Pip'));
    for (const fragment of ['Pip', 'walk 10,000 steps a day', '12 days', 'kept: 2', 'broken: 1', 'a sedentary week']) {
      expect(prompt).toContain(fragment);
    }
  });

  it('nameHash is stable', () => {
    expect(nameHash('Pip')).toBe(nameHash('Pip'));
  });
});
