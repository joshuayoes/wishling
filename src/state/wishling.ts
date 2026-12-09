import { Storage } from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { createDemoWishling } from '@/domain/seed';
import { applyDailySteps, type DailyStepSource } from '@/domain/steps';
import { type StepMode, syncStepsBetween } from '@/domain/stepSync';
import { deathTimestamp } from '@/domain/vitals';
import type { CheckIn, CheckInSource, EulogySource, Wish, Wishling } from '@/domain/wishling';

import { getSimulatedNow } from './clock';

type CheckInExtras = Pick<CheckIn, 'note' | 'photoUri' | 'stepCount'>;

type WishlingState = {
  /** The one pet. null until the setup flow adopts one. */
  wishling: Wishling | null;
  /** Chosen on the Connect screen: real pedometer or scripted demo steps. null before setup. */
  stepMode: StepMode | null;
  setStepMode: (mode: StepMode) => void;
  adopt: (wish: Wish, name: string) => void;
  /** Appends a check-in at simulated now. Several per day are allowed; vitals count one feeding per day. */
  checkIn: (source: CheckInSource, extras?: CheckInExtras) => void;
  /** Feeds for that day if the step goal was met (no-op otherwise). */
  applySteps: (dayStartMs: number, steps: number) => void;
  /** Backfills step feedings for whole days that finished in [fromMs, toMs), e.g. after a time-skip. */
  syncSteps: (fromMs: number, toMs: number, source: DailyStepSource) => Promise<void>;
  /** Stamps diedAt at the true moment of death (last feeding + 10 days). Idempotent. */
  markDead: () => void;
  setEulogy: (text: string, source: EulogySource) => void;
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

function createWishlingId(): string {
  return `wishling-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useWishlingStore = create<WishlingState>()(
  persist(
    (set, get) => ({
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

      applySteps: (dayStartMs, steps) => {
        const wishling = get().wishling;
        if (!wishling) return;
        const updated = applyDailySteps(wishling, dayStartMs, steps);
        if (updated !== wishling) set({ wishling: updated });
      },

      syncSteps: async (fromMs, toMs, source) => {
        const wishling = get().wishling;
        if (!wishling) return;
        const synced = await syncStepsBetween(wishling, fromMs, toMs, source);
        // Only write if nothing else replaced the pet while we were awaiting step counts.
        const latest = get().wishling;
        if (synced !== wishling && latest?.id === wishling.id) {
          set({ wishling: { ...latest, checkIns: mergeCheckIns(latest.checkIns, synced.checkIns) } });
        }
      },

      markDead: () => {
        const wishling = get().wishling;
        if (!wishling || wishling.diedAt !== null) return;
        set({ wishling: { ...wishling, diedAt: deathTimestamp(wishling, getSimulatedNow()) } });
      },

      setEulogy: (text, source) => {
        const wishling = get().wishling;
        if (!wishling) return;
        set({ wishling: { ...wishling, eulogy: text, eulogySource: source } });
      },

      seedDemo: () => set({ wishling: createDemoWishling(getSimulatedNow()) }),

      reset: () => set({ wishling: null, stepMode: null }),
    }),
    {
      name: 'wishling.pet.v1',
      storage: createJSONStorage(() => Storage),
      partialize: (state) => ({ wishling: state.wishling, stepMode: state.stepMode }),
    }
  )
);
