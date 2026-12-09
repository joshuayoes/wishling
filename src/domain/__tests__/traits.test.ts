import { describe, expect, it } from '@jest/globals';

import { DEFAULT_TRAITS, traitsForWish } from '../traits';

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
});
