import { addLocalDays, HOUR_MS } from './time';
import type { Wish, Wishling } from './wishling';

export const DEMO_WISH: Wish = { intent: 'start', goal: 'walk 10,000 steps a day' };
export const DEMO_NAME = 'Pip';

/**
 * Pip as the scripted demo starts: hatched 5 days ago, fed every day since by hitting
 * the step goal (one short day saved by a manual check-in), last fed yesterday. Thriving (health 100).
 */
export function createDemoWishling(simulatedNow: number): Wishling {
  const hatchDayStart = addLocalDays(simulatedNow, -5);
  const fedAt = (daysAgo: number, hour: number) => addLocalDays(simulatedNow, -daysAgo) + hour * HOUR_MS;
  const stepDay = (daysAgo: number, steps: number) => ({ dayStartMs: addLocalDays(simulatedNow, -daysAgo), steps });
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
    dailySteps: [stepDay(5, 10_412), stepDay(4, 12_087), stepDay(3, 6_350), stepDay(2, 10_930), stepDay(1, 11_206)],
    diedAt: null,
    eulogy: null,
    eulogySource: null,
  };
}
