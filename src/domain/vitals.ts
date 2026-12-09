import { addLocalDays, DAY_MS, startOfLocalDay } from './time';
import type {
  CheckIn,
  LifeStage,
  LifeState,
  SceneCondition,
  Wishling,
  WishlingVitals,
} from './wishling';

/** Whole days unfed at which each state begins (design.md §1.3). */
export const LIFE_STATE_THRESHOLD_DAYS = {
  hungry: 2,
  starving: 4,
  dying: 7,
  dead: 10,
} as const;

/** Age in days at which each stage begins. */
export const LIFE_STAGE_THRESHOLD_DAYS = {
  baby: 1,
  adult: 14,
  elder: 60,
} as const;

/** Check-ins that count: not in the (simulated) future and not after death. */
function countedCheckIns(wishling: Wishling, effectiveNow: number): Array<CheckIn> {
  return wishling.checkIns.filter(
    (checkIn) => checkIn.at >= wishling.createdAt && checkIn.at <= effectiveNow
  );
}

/** Last feeding time; hatching counts as a feeding so a new egg isn't born starving. */
export function lastFedAt(wishling: Wishling, effectiveNow: number): number {
  return countedCheckIns(wishling, effectiveNow).reduce(
    (latest, checkIn) => Math.max(latest, checkIn.at),
    wishling.createdAt
  );
}

/**
 * The exact simulated moment this Wishling dies if nobody feeds it: last feeding + 10 days.
 * Use this (not "now") when stamping `diedAt`, so a big time-skip still yields honest dates.
 */
export function deathTimestamp(wishling: Wishling, simulatedNow: number): number {
  if (wishling.diedAt !== null) return wishling.diedAt;
  return lastFedAt(wishling, simulatedNow) + LIFE_STATE_THRESHOLD_DAYS.dead * DAY_MS;
}

function lifeStateFor(daysSinceFed: number): LifeState {
  const wholeDays = Math.floor(daysSinceFed);
  if (wholeDays >= LIFE_STATE_THRESHOLD_DAYS.dead) return 'dead';
  if (wholeDays >= LIFE_STATE_THRESHOLD_DAYS.dying) return 'dying';
  if (wholeDays >= LIFE_STATE_THRESHOLD_DAYS.starving) return 'starving';
  if (wholeDays >= LIFE_STATE_THRESHOLD_DAYS.hungry) return 'hungry';
  return 'thriving';
}

function lifeStageFor(ageDays: number): LifeStage {
  if (ageDays >= LIFE_STAGE_THRESHOLD_DAYS.elder) return 'elder';
  if (ageDays >= LIFE_STAGE_THRESHOLD_DAYS.adult) return 'adult';
  if (ageDays >= LIFE_STAGE_THRESHOLD_DAYS.baby) return 'baby';
  return 'egg';
}

/** Sorted distinct local-day starts that have at least one check-in. Several check-ins in a day = one feeding. */
export function fedDayStarts(wishling: Wishling, effectiveNow: number): Array<number> {
  const dayStarts = new Set(
    countedCheckIns(wishling, effectiveNow).map((checkIn) => startOfLocalDay(checkIn.at))
  );
  return [...dayStarts].sort((first, second) => first - second);
}

function longestStreak(sortedDayStarts: Array<number>): number {
  let longest = 0;
  let current = 0;
  let previousDayStart: number | null = null;
  for (const dayStart of sortedDayStarts) {
    current = previousDayStart !== null && addLocalDays(previousDayStart, 1) === dayStart ? current + 1 : 1;
    longest = Math.max(longest, current);
    previousDayStart = dayStart;
  }
  return longest;
}

/** The whole game: health is a pure function of check-in history and the simulated clock. */
export function deriveWishlingVitals(wishling: Wishling, simulatedNow: number): WishlingVitals {
  // Once dead, the clock stops for this Wishling: stats freeze at the moment of death.
  const effectiveNow = wishling.diedAt ?? simulatedNow;
  const fedAt = lastFedAt(wishling, effectiveNow);
  const daysSinceFed = Math.max(0, (effectiveNow - fedAt) / DAY_MS);
  const lifeState: LifeState = wishling.diedAt !== null ? 'dead' : lifeStateFor(daysSinceFed);
  const hunger =
    lifeState === 'dead'
      ? 100
      : Math.min(100, (daysSinceFed / LIFE_STATE_THRESHOLD_DAYS.dead) * 100);
  const ageDays = Math.max(0, (effectiveNow - wishling.createdAt) / DAY_MS);
  const fedDays = fedDayStarts(wishling, effectiveNow);

  return {
    hunger,
    daysSinceFed,
    lifeState,
    stage: lifeStageFor(ageDays),
    timesFed: fedDays.length,
    longestStreakDays: longestStreak(fedDays),
    ageDays,
  };
}

/** True when vitals say dead but `diedAt` hasn't been stamped yet: the DeathWatcher's trigger. */
export function hasNewlyDied(wishling: Wishling, vitals: WishlingVitals): boolean {
  return vitals.lifeState === 'dead' && wishling.diedAt === null;
}

/** Adapter for either renderer (3D PipCondition or 2D diorama). */
export function hungerToSceneCondition(vitals: WishlingVitals): SceneCondition {
  return { hunger: vitals.hunger / 100, isDead: vitals.lifeState === 'dead' };
}
