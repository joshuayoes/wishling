import { describe, expect, it } from '@jest/globals';

import { buildSeededWishling, isSeedState, SEED_HISTORY, type SeedState } from '../demoSeed';
import { deriveWishlingVitals } from '../vitals';

// Midday, so "today" is well inside one local day whatever the test machine's zone.
const NOW = new Date(2026, 11, 9, 13, 0, 0).getTime();
const STATES = Object.keys(SEED_HISTORY) as Array<SeedState>;

describe('buildSeededWishling', () => {
  for (const intent of ['start', 'stop'] as const) {
    for (const state of STATES) {
      it(`lands a ${intent} wish in ${state}`, () => {
        const pet = buildSeededWishling({ wish: { intent, goal: 'test wish' }, name: ' Tester ', state }, NOW, 'seed-1');
        const vitals = deriveWishlingVitals(pet, NOW);
        expect(vitals.lifeState).toBe(state);
        expect(pet.name).toBe('Tester');
        expect(pet.diedAt !== null).toBe(state === 'dead');
      });
    }
  }

  it('hits the planned health for each state', () => {
    const health = (state: SeedState) =>
      deriveWishlingVitals(buildSeededWishling({ wish: { intent: 'start', goal: 'walk' }, name: 'A', state }, NOW, 'x'), NOW).health;
    expect(health('thriving')).toBe(90);
    expect(health('hungry')).toBe(55);
    expect(health('starving')).toBe(35);
    expect(health('dying')).toBe(15);
    expect(health('dead')).toBe(0);
  });

  it('only accepts known states', () => {
    expect(isSeedState('dying')).toBe(true);
    expect(isSeedState('zombie')).toBe(false);
  });
});
