import { Storage } from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DAY_MS } from '@/domain/time';

type ClockState = {
  /** Added to the real clock. The time-skip controls only ever change this. */
  skipOffsetMs: number;
  simulatedNow: () => number;
  skipDays: (days: number) => void;
  skipMs: (ms: number) => void;
  reset: () => void;
};

export const useClockStore = create<ClockState>()(
  persist(
    (set, get) => ({
      skipOffsetMs: 0,
      simulatedNow: () => Date.now() + get().skipOffsetMs,
      skipDays: (days) => set((state) => ({ skipOffsetMs: state.skipOffsetMs + days * DAY_MS })),
      skipMs: (ms) => set((state) => ({ skipOffsetMs: state.skipOffsetMs + ms })),
      reset: () => set({ skipOffsetMs: 0 }),
    }),
    {
      name: 'wishling.clock.v1',
      storage: createJSONStorage(() => Storage),
      partialize: (state) => ({ skipOffsetMs: state.skipOffsetMs }),
    }
  )
);

/** Simulated "now" outside React (actions, timers). */
export function getSimulatedNow(): number {
  return useClockStore.getState().simulatedNow();
}
