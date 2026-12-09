import { describe, expect, it } from '@jest/globals';

import { hungerToSceneCondition, lifeStateForHealth } from '@/domain/vitals';

import { playLevelFor } from '../yardInteractionState';

const conditionAtHealth = (health: number) =>
  hungerToSceneCondition({ health, lifeState: lifeStateForHealth(health) } as Parameters<
    typeof hungerToSceneCondition
  >[0]);

describe('playLevelFor', () => {
  it('turns play off during setup and the memorial', () => {
    expect(playLevelFor('egg', undefined)).toBe('off');
    expect(playLevelFor('memorial', { hunger: 0, isDead: false })).toBe('off');
  });

  it('turns play off when Pip is dead', () => {
    expect(playLevelFor('pet', { hunger: 1, isDead: true })).toBe('off');
  });

  it('allows full play while thriving or hungry (health 40 and up)', () => {
    expect(playLevelFor('pet', conditionAtHealth(100))).toBe('full');
    expect(playLevelFor('pet', conditionAtHealth(40))).toBe('full');
  });

  it('mutes play when starving or dying (health 39 and down)', () => {
    expect(playLevelFor('pet', conditionAtHealth(39))).toBe('muted');
    expect(playLevelFor('pet', conditionAtHealth(5))).toBe('muted');
  });
});
