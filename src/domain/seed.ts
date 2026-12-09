import { addLocalDays, HOUR_MS } from './time';
import type { Wish, Wishling } from './wishling';

export const DEMO_WISH: Wish = { intent: 'start', goal: 'walk 10,000 steps a day' };
export const DEMO_NAME = 'Pip';

/**
 * Pip as the scripted demo starts: hatched 5 days ago, fed every day since by hitting
 * the step goal (one manual check-in mixed in), last fed yesterday evening. Thriving.
 */
export function createDemoWishling(simulatedNow: number): Wishling {
  const hatchDayStart = addLocalDays(simulatedNow, -5);
  const fedAt = (daysAgo: number, hour: number) => addLocalDays(simulatedNow, -daysAgo) + hour * HOUR_MS;
  return {
    id: 'demo-pip',
    name: DEMO_NAME,
    wish: DEMO_WISH,
    species: 'pip',
    createdAt: hatchDayStart + 9 * HOUR_MS,
    checkIns: [
      { at: fedAt(5, 18), source: 'steps', stepCount: 10_412 },
      { at: fedAt(4, 19), source: 'steps', stepCount: 12_087 },
      { at: fedAt(3, 8), source: 'manual', note: 'Walked to the farmers market' },
      { at: fedAt(2, 17), source: 'steps', stepCount: 10_930 },
      { at: fedAt(1, 20), source: 'steps', stepCount: 11_206 },
    ],
    diedAt: null,
    eulogy: null,
    eulogySource: null,
  };
}
