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

describe('evidenceSourcesForWish: audience-style wishes', () => {
  const sources = (goal: string, intent: 'start' | 'stop' = 'start') => evidenceSourcesForWish({ intent, goal });

  it('reads motion from jogging, stairs and workouts', () => {
    expect(sources('jog every morning')).toEqual(['motion', 'manual']);
    expect(sources('take the stairs at work')).toEqual(['motion', 'manual']);
    expect(sources('work out three times a week')).toEqual(['motion', 'manual']);
    expect(sources('exercise before breakfast')).toEqual(['motion', 'manual']);
    expect(sources('run a 5k')).toEqual(['motion', 'manual']);
    expect(sources('stop running late', 'stop')).toEqual(['motion', 'manual']);
  });

  it('reads location from the gym, commute, office and beach', () => {
    expect(sources('go to the gym 3x a week')).toEqual(['location', 'manual']);
    expect(sources('bike my commute')).toEqual(['location', 'manual']);
    expect(sources('walk to the office')).toEqual(['motion', 'location', 'manual']);
    expect(sources('walk on the beach at sunset')).toEqual(['motion', 'location', 'manual']);
  });

  it('asks only for manual check-ins when nothing matches', () => {
    expect(sources('stop doom-scrolling after 11pm', 'stop')).toEqual(['manual']);
    expect(sources('read 20 pages a night')).toEqual(['manual']);
  });

  it('does not match keywords inside other words', () => {
    expect(sources('learn gymnastics')).toEqual(['manual']);
    expect(sources('stop parking illegally', 'stop')).toEqual(['manual']);
    expect(sources('finish my schoolwork')).toEqual(['manual']);
    expect(sources('prune the shrubs')).toEqual(['manual']);
  });
});
