import { Storage } from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { createDemoWishling } from '@/domain/seed';
import { applyDailySteps, type DailyStepSource } from '@/domain/steps';
import { type StepMode, syncStepsBetween } from '@/domain/stepSync';
import { PLAY_RULES, withPlayRecorded } from '@/domain/play';
import { startOfLocalDay } from '@/domain/time';
import { deathTimestamp, deriveWishlingVitals } from '@/domain/vitals';
import type {
  CheckIn,
  CheckInSource,
  DailyStepRecord,
  EulogySource,
  PlayKind,
  Wish,
  Wishling,
} from '@/domain/wishling';

import { getSimulatedNow } from './clock';

type CheckInExtras = Pick<CheckIn, 'note' | 'photoUri' | 'stepCount'>;

type WishlingState = {
  /** The one pet. null until the setup flow adopts one. */
  wishling: Wishling | null;
  /** Chosen on the Connect screen: real pedometer or scripted demo steps. null before setup. */
  stepMode: StepMode | null;
  setStepMode: (mode: StepMode) => void;
  adopt: (wish: Wish, name: string) => void;
  /** Appends a check-in at simulated now. Several per day are allowed; a day is fulfilled once. */
  checkIn: (source: CheckInSource, extras?: CheckInExtras) => void;
  /** "I slipped": a 'slip' check-in at simulated now. Violates today for a stop wish. */
  reportSlip: (note?: string) => void;
  /** Records a day's step total (keeps the larger count) and feeds that day if it met the goal. */
  recordDailySteps: (dayStartMs: number, steps: number) => void;
  /** Alias of recordDailySteps, kept for existing callers. */
  applySteps: (dayStartMs: number, steps: number) => void;
  /** Backfills step records for whole days that finished in [fromMs, toMs), e.g. after a time-skip. */
  syncSteps: (fromMs: number, toMs: number, source: DailyStepSource) => Promise<void>;
  /** Stamps diedAt at the true moment of death (end of the day health hit 0). Idempotent; no-op while alive. */
  markDead: () => void;
  setEulogy: (text: string, source: EulogySource) => void;
  /**
   * Yard play: records a kind of play for the simulated day and returns the health it added
   * (0 if already played that way today, at the daily cap, too weak to play, dead, or no pet).
   */
  recordPlay: (kind: PlayKind) => number;
  /** The last play treat that actually raised health, for the "+2 ❤️" float. Not persisted. */
  lastPlayBonus: { amount: number; id: number } | null;
  seedDemo: () => void;
  reset: () => void;
};

/** Union of two check-in lists by timestamp + source, sorted (guards against a check-in made mid-sync). */
function mergeCheckIns(current: Array<CheckIn>, synced: Array<CheckIn>): Array<CheckIn> {
  const seen = new Set<string>();
  const merged: Array<CheckIn> = [];
  for (const checkIn of [...current, ...synced]) {
    const key = `${checkIn.at}:${checkIn.source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(checkIn);
  }
  return merged.sort((first, second) => first.at - second.at);
}

/** Union of two step-record lists, keeping the larger count per day. */
function mergeStepRecords(current: Array<DailyStepRecord>, synced: Array<DailyStepRecord>): Array<DailyStepRecord> {
  const byDay = new Map<number, number>();
  for (const record of [...current, ...synced]) {
    byDay.set(record.dayStartMs, Math.max(byDay.get(record.dayStartMs) ?? 0, record.steps));
  }
  return [...byDay.entries()]
    .map(([dayStartMs, steps]) => ({ dayStartMs, steps }))
    .sort((first, second) => first.dayStartMs - second.dayStartMs);
}

function createWishlingId(): string {
  return `wishling-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

type PersistedWishlingState = Pick<WishlingState, 'wishling' | 'stepMode'>;

export const useWishlingStore = create<WishlingState>()(
  persist(
    (set, get) => {
      const recordDailySteps = (dayStartMs: number, steps: number) => {
        const wishling = get().wishling;
        if (!wishling) return;
        const updated = applyDailySteps(wishling, dayStartMs, steps);
        if (updated !== wishling) set({ wishling: updated });
      };

      return {
        wishling: null,
        stepMode: null,

        setStepMode: (mode) => set({ stepMode: mode }),

        adopt: (wish, name) =>
          set({
            wishling: {
              id: createWishlingId(),
              name: name.trim(),
              wish: { intent: wish.intent, goal: wish.goal.trim() },
              species: 'pip',
              createdAt: getSimulatedNow(),
              checkIns: [],
              dailySteps: [],
              diedAt: null,
              eulogy: null,
              eulogySource: null,
            },
          }),

        checkIn: (source, extras = {}) => {
          const wishling = get().wishling;
          if (!wishling || wishling.diedAt !== null) return;
          set({
            wishling: {
              ...wishling,
              checkIns: [...wishling.checkIns, { at: getSimulatedNow(), source, ...extras }],
            },
          });
        },

        reportSlip: (note) => get().checkIn('slip', note === undefined ? {} : { note }),

        recordDailySteps,
        applySteps: recordDailySteps,

        syncSteps: async (fromMs, toMs, source) => {
          const wishling = get().wishling;
          if (!wishling) return;
          const synced = await syncStepsBetween(wishling, fromMs, toMs, source);
          // Only write if nothing else replaced the pet while we were awaiting step counts.
          const latest = get().wishling;
          if (synced !== wishling && latest?.id === wishling.id) {
            set({
              wishling: {
                ...latest,
                checkIns: mergeCheckIns(latest.checkIns, synced.checkIns),
                dailySteps: mergeStepRecords(latest.dailySteps ?? [], synced.dailySteps ?? []),
              },
            });
          }
        },

        markDead: () => {
          const wishling = get().wishling;
          if (!wishling || wishling.diedAt !== null) return;
          const diedAt = deathTimestamp(wishling, getSimulatedNow());
          if (diedAt !== null) set({ wishling: { ...wishling, diedAt } });
        },

        setEulogy: (text, source) => {
          const wishling = get().wishling;
          if (!wishling) return;
          set({ wishling: { ...wishling, eulogy: text, eulogySource: source } });
        },

        recordPlay: (kind) => {
          const wishling = get().wishling;
          if (!wishling || wishling.diedAt !== null) return 0;
          const now = getSimulatedNow();
          const before = deriveWishlingVitals(wishling, now);
          if (before.lifeState === 'dead' || before.health < PLAY_RULES.minHealthToPlay) return 0;
          const updated = withPlayRecorded(wishling, startOfLocalDay(now), kind);
          if (updated === wishling) return 0;
          const amount = deriveWishlingVitals(updated, now).health - before.health;
          const previousId = get().lastPlayBonus?.id ?? 0;
          set({ wishling: updated, ...(amount > 0 ? { lastPlayBonus: { amount, id: previousId + 1 } } : {}) });
          return amount;
        },
        lastPlayBonus: null,

        seedDemo: () => set({ wishling: createDemoWishling(getSimulatedNow()) }),

        reset: () => set({ wishling: null, stepMode: null }),
      };
    },
    {
      name: 'wishling.pet.v1',
      version: 2,
      storage: createJSONStorage(() => Storage),
      partialize: (state): PersistedWishlingState => ({ wishling: state.wishling, stepMode: state.stepMode }),
      // v1 pets predate per-day step records.
      migrate: (persisted) => {
        const state = persisted as PersistedWishlingState;
        if (state.wishling && !Array.isArray(state.wishling.dailySteps)) {
          return { ...state, wishling: { ...state.wishling, dailySteps: [] } };
        }
        return state;
      },
    }
  )
);
