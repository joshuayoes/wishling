import { describe, expect, it } from '@jest/globals';

import { describeWish } from '../wish';

describe('describeWish', () => {
  it('reads a start wish as the goal itself', () => {
    expect(describeWish({ intent: 'start', goal: 'walk 10,000 steps a day' })).toBe('walk 10,000 steps a day');
  });

  it('prefixes a stop wish with "stop" once', () => {
    expect(describeWish({ intent: 'stop', goal: 'doomscrolling' })).toBe('stop doomscrolling');
    expect(describeWish({ intent: 'stop', goal: 'Stop doomscrolling' })).toBe('Stop doomscrolling');
  });

  it('trims whitespace and trailing punctuation, and handles empty goals', () => {
    expect(describeWish({ intent: 'start', goal: '  read nightly.  ' })).toBe('read nightly');
    expect(describeWish({ intent: 'stop', goal: '   ' })).toBe('…');
  });
});
