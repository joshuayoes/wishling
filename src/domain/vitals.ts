import { playBonusForDay } from './play';
import { DAILY_STEP_GOAL } from './steps';
import { addLocalDays, DAY_MS, startOfLocalDay } from './time';
import type {
  CheckIn,
  ClassifiedDay,
  DayOutcome,
  LifeStage,
  LifeState,
  SceneCondition,
  TodayStatus,
  Wishling,
  WishlingVitals,
} from './wishling';

/**
 * Carter's per-day ledger. Health is replayed from history, never stored.
 * Yard play adds a small treat on top (see `PLAY_RULES` in ./play): a lift for the rest of
 * today only. It is never banked, so it can't change when (or whether) a Wishling dies.
 */
export const HEALTH_RULES = {
  start: 60,
  max: 100,
  fulfilled: 15,
  violated: -20,
  missing: 0,
} as const;

/** Lowest health at which each state begins; anything ≤ 0 is dead. */
export const LIFE_STATE_MIN_HEALTH = {
  thriving: 70,
  hungry: 40,
  starving: 20,
  dying: 1,
} as const;

/** Age in days at which each stage begins. */
export const LIFE_STAGE_THRESHOLD_DAYS = {
  baby: 1,
  adult: 14,
  elder: 60,
} as const;

const HEALTH_DELTA: Record<DayOutcome, number> = {
  fulfilled: HEALTH_RULES.fulfilled,
  violated: HEALTH_RULES.violated,
  missing: HEALTH_RULES.missing,
};

type DayVerdict = DayOutcome | 'pending';

type Ledger = {
  days: Array<ClassifiedDay>;
  health: number;
  /** When health first reached 0, if it has. */
  deathAt: number | null;
  todayStatus: TodayStatus;
};

/** Check-ins that count: not before hatching and not after `until` (simulated now, or death). */
function countedCheckIns(wishling: Wishling, until: number): Array<CheckIn> {
  return wishling.checkIns.filter((checkIn) => checkIn.at >= wishling.createdAt && checkIn.at <= until);
}

function stepsRecordedFor(wishling: Wishling, dayStartMs: number): number | undefined {
  // `?? []` tolerates pets persisted before step records existed.
  return (wishling.dailySteps ?? []).find((record) => record.dayStartMs === dayStartMs)?.steps;
}

/**
 * Judges one day. A finished day is fulfilled, violated or missing; an unfinished day is
 * 'pending' unless it's already decided (start wish fulfilled, stop wish slipped).
 */
function judgeDay(wishling: Wishling, checkIns: Array<CheckIn>, dayStartMs: number, isComplete: boolean): DayVerdict {
  const dayEndMs = addLocalDays(dayStartMs, 1);
  const dayCheckIns = checkIns.filter((checkIn) => checkIn.at >= dayStartMs && checkIn.at < dayEndMs);
  if (wishling.wish.intent === 'stop') {
    if (dayCheckIns.some((checkIn) => checkIn.source === 'slip')) return 'violated';
    return isComplete ? 'fulfilled' : 'pending';
  }
  const steps = stepsRecordedFor(wishling, dayStartMs);
  const checkedIn = dayCheckIns.some((checkIn) => checkIn.source !== 'slip');
  if (checkedIn || (steps !== undefined && steps >= DAILY_STEP_GOAL)) return 'fulfilled';
  if (!isComplete) return 'pending';
  return steps !== undefined ? 'violated' : 'missing';
}

/** Replays every day from hatching to `simulatedNow` (or death), applying the health rules. */
function replayLedger(wishling: Wishling, simulatedNow: number): Ledger {
  const until = wishling.diedAt ?? simulatedNow;
  const checkIns = countedCheckIns(wishling, until);
  const days: Array<ClassifiedDay> = [];
  let health: number = HEALTH_RULES.start;
  let deathAt: number | null = null;
  let todayStatus: TodayStatus = 'pending';
  /** Today's play treat: a lift for the rest of the day, never carried into the ledger. */
  let openDayPlayBonus = 0;
  const lastDayStart = startOfLocalDay(until);

  for (let dayStart = startOfLocalDay(wishling.createdAt); dayStart <= lastDayStart; dayStart = addLocalDays(dayStart, 1)) {
    const dayEnd = addLocalDays(dayStart, 1);
    const isComplete = dayEnd <= until;
    const verdict = judgeDay(wishling, checkIns, dayStart, isComplete);
    if (!isComplete) {
      todayStatus = verdict === 'fulfilled' || verdict === 'violated' ? verdict : 'pending';
      // A slip spoils the treat; otherwise today's play lifts Pip until midnight.
      openDayPlayBonus = verdict === 'violated' ? 0 : playBonusForDay(wishling, dayStart);
    }
    if (verdict === 'pending') continue;

    const steps = stepsRecordedFor(wishling, dayStart);
    days.push(steps === undefined ? { dayStartMs: dayStart, outcome: verdict } : { dayStartMs: dayStart, outcome: verdict, steps });
    health = Math.min(HEALTH_RULES.max, health + HEALTH_DELTA[verdict]);
    if (health <= 0) {
      health = 0;
      // A finished day kills at its end; a slip today kills now.
      deathAt = isComplete ? dayEnd : until;
      break;
    }
  }

  if (wishling.diedAt !== null) return { days, health: 0, deathAt: wishling.diedAt, todayStatus };
  if (deathAt !== null) return { days, health, deathAt, todayStatus };
  return { days, health: Math.min(HEALTH_RULES.max, health + openDayPlayBonus), deathAt, todayStatus };
}

/** Every judged day, oldest first: finished days plus today if it's already decided. Frozen at death. */
export function classifyDays(wishling: Wishling, simulatedNow: number): Array<ClassifiedDay> {
  return replayLedger(wishling, simulatedNow).days;
}

/** When this Wishling died (end of the day that took health to 0), or null while alive. Use it to stamp `diedAt`. */
export function deathTimestamp(wishling: Wishling, simulatedNow: number): number | null {
  return replayLedger(wishling, simulatedNow).deathAt;
}

/** Health → life state: ≥70 thriving, 40–69 hungry, 20–39 starving, 1–19 dying, ≤0 dead. */
export function lifeStateForHealth(health: number): LifeState {
  if (health <= 0) return 'dead';
  if (health >= LIFE_STATE_MIN_HEALTH.thriving) return 'thriving';
  if (health >= LIFE_STATE_MIN_HEALTH.hungry) return 'hungry';
  if (health >= LIFE_STATE_MIN_HEALTH.starving) return 'starving';
  return 'dying';
}

function lifeStageFor(ageDays: number): LifeStage {
  if (ageDays >= LIFE_STAGE_THRESHOLD_DAYS.elder) return 'elder';
  if (ageDays >= LIFE_STAGE_THRESHOLD_DAYS.adult) return 'adult';
  if (ageDays >= LIFE_STAGE_THRESHOLD_DAYS.baby) return 'baby';
  return 'egg';
}

function longestFulfilledStreak(days: Array<ClassifiedDay>): number {
  let longest = 0;
  let current = 0;
  let previousDayStart: number | null = null;
  for (const day of days) {
    const continues = previousDayStart !== null && addLocalDays(previousDayStart, 1) === day.dayStartMs;
    current = day.outcome !== 'fulfilled' ? 0 : continues ? current + 1 : 1;
    longest = Math.max(longest, current);
    previousDayStart = day.dayStartMs;
  }
  return longest;
}

/** The whole game: health is a pure function of the wish, check-ins, step records and the simulated clock. */
export function deriveWishlingVitals(wishling: Wishling, simulatedNow: number): WishlingVitals {
  const ledger = replayLedger(wishling, simulatedNow);
  // Once dead, the clock stops for this Wishling: stats freeze at the moment of death.
  const effectiveNow = ledger.deathAt !== null ? Math.min(ledger.deathAt, simulatedNow) : simulatedNow;
  const fulfilledDays = ledger.days.filter((day) => day.outcome === 'fulfilled');
  const lastFulfilled = fulfilledDays.at(-1);
  const lastFedMoment =
    lastFulfilled === undefined ? wishling.createdAt : Math.min(effectiveNow, addLocalDays(lastFulfilled.dayStartMs, 1));
  const ageDays = Math.max(0, (effectiveNow - wishling.createdAt) / DAY_MS);

  return {
    health: ledger.health,
    hunger: 100 - ledger.health,
    daysSinceFed: Math.max(0, (effectiveNow - lastFedMoment) / DAY_MS),
    lifeState: lifeStateForHealth(ledger.health),
    stage: lifeStageFor(ageDays),
    todayStatus: ledger.todayStatus,
    timesFed: fulfilledDays.length,
    longestStreakDays: longestFulfilledStreak(ledger.days),
    ageDays,
  };
}

/** True when vitals say dead but `diedAt` hasn't been stamped yet: the DeathWatcher's trigger. */
export function hasNewlyDied(wishling: Wishling, vitals: WishlingVitals): boolean {
  return vitals.lifeState === 'dead' && wishling.diedAt === null;
}

/** Adapter for the renderer (3D PipCondition): hunger = (100 − health) / 100. */
export function hungerToSceneCondition(vitals: WishlingVitals): SceneCondition {
  return { hunger: (100 - vitals.health) / 100, isDead: vitals.lifeState === 'dead' };
}
