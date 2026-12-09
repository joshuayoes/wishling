import { describe, expect, it } from '@jest/globals';

import { footfallCue, happinessCue, soundForYardEvent, volumeForSound } from '../yardSoundCues';

describe('volumeForSound', () => {
  it('plays footsteps quietly and everything else at full volume', () => {
    expect(volumeForSound('pad-left')).toBe(0.4);
    expect(volumeForSound('pad-right')).toBe(0.4);
    expect(volumeForSound('coo')).toBe(1);
  });
});

describe('soundForYardEvent', () => {
  it('maps play moments to sounds and keeps hatch beats and taps silent', () => {
    expect(soundForYardEvent('petTick')).toBe('coo');
    expect(soundForYardEvent('swingPush')).toBe('swing');
    expect(soundForYardEvent('appleDrop')).toBe('apple-plop');
    expect(soundForYardEvent('pipEats')).toBe('health-up');
    expect(soundForYardEvent('ballThrow')).toBe('apple-plop');
    expect(soundForYardEvent('appleShake')).toBe('apple-rustle');
    expect(soundForYardEvent('footstepLeft')).toBe('pad-left');
    expect(soundForYardEvent('footstepRight')).toBe('pad-right');
    expect(soundForYardEvent('moodUp')).toBe('health-up');
    expect(soundForYardEvent('moodDown')).toBe('health-down');
    expect(soundForYardEvent('gateOpen')).toBe('gate-open');
    expect(soundForYardEvent('gateClose')).toBe('gate-close');
    expect(soundForYardEvent('tap')).toBeUndefined();
    expect(soundForYardEvent('hatchTick')).toBeUndefined();
    expect(soundForYardEvent('hatchBurst')).toBeUndefined();
  });
});

describe('footfallCue', () => {
  it('pads on alternating gait contacts, not between contacts or while stationary', () => {
    expect(footfallCue(0, 0, false)).toBeUndefined();
    expect(footfallCue(1, 2, true)).toBeUndefined();
    expect(footfallCue(3, 3.2, false)).toBeUndefined();
    expect(footfallCue(3, 3.2, true)).toBe('pad-left');
    expect(footfallCue(6.2, 6.4, true)).toBe('pad-right');
  });
});

describe('happinessCue', () => {
  it('ignores tiny or too-soon changes', () => {
    expect(happinessCue(0.5, 0.52, 5)).toBeUndefined();
    expect(happinessCue(0.5, 0.6, 1.4)).toBeUndefined();
    expect(happinessCue(0.5, 0.6, 1.5)).toBe('health-up');
    expect(happinessCue(0.6, 0.5, 2)).toBe('health-down');
  });
});
