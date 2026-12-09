import { Storage } from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { createDemoWishling } from '@/domain/seed';
import { applyDailySteps } from '@/domain/steps';
import { deathTimestamp } from '@/domain/vitals';
import type { CheckIn, CheckInSource, EulogySource, Wish, Wishling } from '@/domain/wishling';

import { getSimulatedNow } from './clock';

type CheckInExtras = Pick<CheckIn, 'note' | 'photoUri' | 'stepCount'>;

type WishlingState = {
  /** The one pet. null until the setup flow adopts one. */
  wishling: Wishling | null;
  adopt: (wish: Wish, name: string) => void;
  /** Appends a check-in at simulated now. Several per day are allowed; vitals count one feeding per day. */
  checkIn: (source: CheckInSource, extras?: CheckInExtras) => void;
  /** Feeds for that day if the step goal was met (no-op otherwise). */
  applySteps: (dayStartMs: number, steps: number) => void;
  /** Stamps diedAt at the true moment of death (last feeding + 10 days). Idempotent. */
  markDead: () => void;
  setEulogy: (text: string, source: EulogySource) => void;
  seedDemo: () => void;
  reset: () => void;
};

function createWishlingId(): string {
  return `wishling-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useWishlingStore = create<WishlingState>()(
  persist(
    (set, get) => ({
      wishling: null,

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

      reset: () => set({ wishling: null }),
    }),
    {
      name: 'wishling.pet.v1',
      storage: createJSONStorage(() => Storage),
      partialize: (state) => ({ wishling: state.wishling }),
    }
  )
);
