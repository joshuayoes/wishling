/**
 * TEMPORARY SHIM — delete when the health-model branch merges.
 *
 * Mirrors the agreed contract so the UI can be built in parallel:
 * - WishlingVitals gains `health` (0–100) and `todayStatus`.
 * - The store gains `reportSlip(note?)` and `recordDailySteps(dayStartMs, steps)`.
 *
 * To remove: replace `deriveContractVitals` with `deriveWishlingVitals`, and
 * `useContractActions()` with the store's own `reportSlip` / `recordDailySteps`.
 */
import { create } from 'zustand';

import { DAILY_STEP_GOAL } from '@/domain/steps';
import { isSameLocalDay, startOfLocalDay } from '@/domain/time';
import { deriveWishlingVitals } from '@/domain/vitals';
import type { Wishling, WishlingVitals } from '@/domain/wishling';
import { getSimulatedNow } from '@/state/clock';
import { useWishlingStore } from '@/state/wishling';

export type TodayStatus = 'fulfilled' | 'violated' | 'pending';

export type ContractVitals = WishlingVitals & {
  /** 0 = dead, 100 = perfect. */
  health: number;
  todayStatus: TodayStatus;
};

type Slip = { at: number; note?: string };

/** In-memory slips until the real store records them. */
const useShimSlipStore = create<{ slips: Array<Slip> }>()(() => ({ slips: [] }));

/**
 * `slipRevision` (from useShimSlips) is unused except as an input, so the React Compiler
 * recomputes when a slip is reported (slips live outside React here).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function deriveContractVitals(wishling: Wishling, simulatedNow: number, slipRevision: number): ContractVitals {
  const vitals = deriveWishlingVitals(wishling, simulatedNow);
  const slips = useShimSlipStore.getState().slips;
  const slippedToday = slips.some((slip) => isSameLocalDay(slip.at, simulatedNow));
  const fedToday = wishling.checkIns.some((checkIn) => isSameLocalDay(checkIn.at, simulatedNow));
  const health = vitals.lifeState === 'dead' ? 0 : Math.max(0, Math.min(100, 100 - vitals.hunger - slips.length * 20));
  let todayStatus: TodayStatus = 'pending';
  if (wishling.wish.intent === 'stop') todayStatus = slippedToday ? 'violated' : 'pending';
  else if (fedToday) todayStatus = 'fulfilled';
  return { ...vitals, health, todayStatus };
}

/** Re-render when shim slips change (the real store will do this for free). */
export function useShimSlips(): number {
  return useShimSlipStore((state) => state.slips.length);
}

export function useContractActions() {
  return {
    reportSlip: (note?: string) =>
      useShimSlipStore.setState((state) => ({ slips: [...state.slips, { at: getSimulatedNow(), note }] })),
    /**
     * Today's goal is stamped at "now" (not noon, which can still be in the simulated future);
     * past days go through the existing noon-stamped applySteps.
     */
    recordDailySteps: (dayStartMs: number, steps: number) => {
      const store = useWishlingStore.getState();
      if (dayStartMs === startOfLocalDay(getSimulatedNow())) {
        if (steps < DAILY_STEP_GOAL) return;
        const wishling = store.wishling;
        const fedToday = wishling?.checkIns.some((checkIn) => isSameLocalDay(checkIn.at, dayStartMs)) ?? true;
        if (!fedToday) store.checkIn('steps', { stepCount: steps });
        return;
      }
      store.applySteps(dayStartMs, steps);
    },
  };
}
