import { describe, expect, it } from '@jest/globals';

import { DEFAULT_LOOK, DEFAULT_TRAITS, lookForWish, traitsForWish } from '../traits';

describe('traitsForWish', () => {
  it('makes walkers a Trail Sprout', () => {
    expect(traitsForWish({ intent: 'start', goal: 'walk 10,000 steps a day' }).speciesTitle).toBe('Trail Sprout');
    expect(traitsForWish({ intent: 'start', goal: 'Walk in the park each morning' }).speciesTitle).toBe('Trail Sprout');
  });

  it('maps other wishes by keyword', () => {
    expect(traitsForWish({ intent: 'start', goal: 'read 20 pages' }).speciesTitle).toBe('Bookworm Bud');
    expect(traitsForWish({ intent: 'stop', goal: 'doomscrolling after midnight' }).speciesTitle).toBe('Unplugged Sprout');
  });

  it('falls back to the default', () => {
    expect(traitsForWish({ intent: 'start', goal: 'call grandma' })).toEqual(DEFAULT_TRAITS);
    expect(traitsForWish({ intent: 'start', goal: '' })).toEqual(DEFAULT_TRAITS);
  });

  it('always returns a hex accent colour', () => {
    expect(traitsForWish({ intent: 'start', goal: 'drink more water' }).accentColor).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it('makes stair-climbers and exercisers Trail Sprouts too', () => {
    expect(traitsForWish({ intent: 'start', goal: 'take the stairs at work' }).speciesTitle).toBe('Trail Sprout');
    expect(traitsForWish({ intent: 'start', goal: 'exercise before breakfast' }).speciesTitle).toBe('Trail Sprout');
  });
});

describe('lookForWish', () => {
  const walk = { intent: 'start' as const, goal: 'walk 10,000 steps a day' };
  const goals = [
    'jog every morning',
    'read 20 pages a night',
    'stop doom-scrolling after 11pm',
    'drink more water',
    'call grandma',
    'meditate for ten minutes',
  ];

  it('keeps the demo wish looking exactly like default Pip', () => {
    expect(lookForWish(walk)).toEqual(DEFAULT_LOOK);
  });

  it('is deterministic and ignores case and spacing', () => {
    expect(lookForWish(walk)).toEqual(lookForWish(walk));
    expect(lookForWish({ intent: 'stop', goal: '  WALK  10,000 steps a DAY ' })).toEqual(lookForWish(walk));
  });

  it('falls back to the default look for an empty wish', () => {
    expect(lookForWish({ intent: 'start', goal: '   ' })).toEqual(DEFAULT_LOOK);
  });

  it('stays in tasteful ranges', () => {
    for (const goal of [...goals, 'go to the gym 3x a week', 'cook dinner at home']) {
      const look = lookForWish({ intent: 'start', goal });
      expect(look.bodyHue).toBeGreaterThanOrEqual(0);
      expect(look.bodyHue).toBeLessThan(360);
      expect(look.leafColor).toMatch(/^#[0-9a-f]{6}$/i);
      expect(look.spotColor).toMatch(/^#[0-9a-f]{6}$/i);
      expect(look.spotCount).toBeGreaterThanOrEqual(0);
      expect(look.spotCount).toBeLessThanOrEqual(3);
      expect(look.sizeScale).toBeGreaterThanOrEqual(0.9);
      expect(look.sizeScale).toBeLessThanOrEqual(1.1);
      expect(Math.abs(look.tilt)).toBeLessThanOrEqual(8);
    }
  });

  it('gives different wishes different looks', () => {
    const looks = goals.map((goal) => lookForWish({ intent: 'start', goal }));
    expect(new Set(looks.map((look) => JSON.stringify(look))).size).toBe(goals.length);
    expect(new Set(looks.map((look) => look.bodyHue)).size).toBeGreaterThan(2);
  });
});
