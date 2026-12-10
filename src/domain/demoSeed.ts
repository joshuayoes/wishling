import { deathTimestamp } from './vitals';
import { addLocalDays, HOUR_MS } from './time';
import type { DayOutcome, LifeState, Wish, Wishling } from './wishling';

/** The life state a seeded demo pet should open in. */
export type SeedState = LifeState;

export type DemoSeedRequest = {
  wish: Wish;
  name: string;
  state: SeedState;
};

/**
 * Past-day outcomes, oldest first, that land a new pet (health 60) in each life state:
 * fulfilled +15, violated −20, so thriving 90, hungry 55, starving 35, dying 15, dead −5.
 * Today stays open, so nothing the viewer does is pre-decided.
 */
export const SEED_HISTORY: Record<SeedState, Array<Exclude<DayOutcome, 'missing'>>> = {
  thriving: ['fulfilled', 'fulfilled'],
  hungry: ['fulfilled', 'violated'],
  starving: ['fulfilled', 'violated', 'violated'],
  dying: ['fulfilled', 'violated', 'violated', 'violated'],
  dead: ['fulfilled', 'violated', 'violated', 'violated', 'violated'],
};

export function isSeedState(value: string): value is SeedState {
  return value in SEED_HISTORY;
}

/**
 * A pet hatched N days ago whose per-day ledger replays to the requested life state.
 * Start wishes are fed by a check-in and starved by a short step day; stop wishes keep a
 * day by simply finishing it and break it with a slip.
 */
export function buildSeededWishling(request: DemoSeedRequest, simulatedNow: number, id: string): Wishling {
  const history = SEED_HISTORY[request.state];
  const dayStart = (daysAgo: number) => addLocalDays(simulatedNow, -daysAgo);
  const checkIns: Wishling['checkIns'] = [];
  const dailySteps: Wishling['dailySteps'] = [];

  history.forEach((outcome, index) => {
    const daysAgo = history.length - index;
    const start = dayStart(daysAgo);
    if (request.wish.intent === 'start') {
      if (outcome === 'fulfilled') checkIns.push({ at: start + 18 * HOUR_MS, source: 'manual' });
      else dailySteps.push({ dayStartMs: start, steps: 1_200 });
    } else if (outcome === 'violated') {
      checkIns.push({ at: start + 22 * HOUR_MS, source: 'slip' });
    }
  });

  const wishling: Wishling = {
    id,
    name: request.name.trim(),
    wish: { intent: request.wish.intent, goal: request.wish.goal.trim() },
    species: 'pip',
    createdAt: dayStart(history.length) + 9 * HOUR_MS,
    checkIns,
    dailySteps,
    diedAt: null,
    eulogy: null,
    eulogySource: null,
  };
  return request.state === 'dead' ? { ...wishling, diedAt: deathTimestamp(wishling, simulatedNow) } : wishling;
}
