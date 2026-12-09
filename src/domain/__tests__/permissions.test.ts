import { describe, expect, it } from '@jest/globals';

import { evidenceSourcesForWish, wishUsesSteps } from '../permissions';

describe('evidenceSourcesForWish', () => {
  it('asks for motion for a steps wish', () => {
    expect(evidenceSourcesForWish({ intent: 'start', goal: 'walk 10,000 steps a day' })).toEqual(['motion', 'manual']);
  });

  it('adds location for a wish about the park', () => {
    expect(evidenceSourcesForWish({ intent: 'start', goal: 'Walk in the park each morning' })).toEqual([
      'motion',
      'location',
      'manual',
    ]);
  });

  it('matches word stems (running, hiking) but not mid-word', () => {
    expect(wishUsesSteps({ intent: 'start', goal: 'go running' })).toBe(true);
    expect(wishUsesSteps({ intent: 'start', goal: 'go hiking on weekends' })).toBe(true);
    expect(wishUsesSteps({ intent: 'start', goal: 'eat a sandwich' })).toBe(false);
    expect(wishUsesSteps({ intent: 'start', goal: 'prune shrubs' })).toBe(false);
  });

  it('asks for photos for cooking', () => {
    expect(evidenceSourcesForWish({ intent: 'start', goal: 'cook dinner at home' })).toEqual(['photo', 'manual']);
  });

  it('falls back to manual only', () => {
    expect(evidenceSourcesForWish({ intent: 'stop', goal: 'doomscrolling after midnight' })).toEqual(['manual']);
    expect(evidenceSourcesForWish({ intent: 'start', goal: '   ' })).toEqual(['manual']);
  });

  it('is case-insensitive', () => {
    expect(evidenceSourcesForWish({ intent: 'start', goal: 'HIT THE GYM' })).toEqual(['location', 'manual']);
  });
});
