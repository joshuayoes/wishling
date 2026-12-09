/**
 * TEMPORARY SHIM for the health-model branch landing in parallel (Carter's per-day score).
 * It implements the agreed contract on top of today's "days since fed" model so the funeral
 * can ship first. After that branch merges, delete this file and import these from
 * `@/domain/vitals` instead (`classifyDays` is part of the contract; the death time should
 * come from whatever the new model exposes, or `wishling.diedAt` once stamped).
 */
import type { DayOutcome } from '@/domain/obituary';
import { addLocalDays, startOfLocalDay } from '@/domain/time';
import { deathTimestamp, fedDayStarts } from '@/domain/vitals';
import type { Wishling } from '@/domain/wishling';

/** Contract: one outcome per judged local day, oldest first. Today is judged only once fed. */
export function classifyDays(wishling: Wishling, simulatedNow: number): Array<DayOutcome> {
  const effectiveNow = wishling.diedAt ?? simulatedNow;
  const fedDays = new Set(fedDayStarts(wishling, effectiveNow));
  const todayStart = startOfLocalDay(effectiveNow);
  const outcomes: Array<DayOutcome> = [];
  for (let dayStart = startOfLocalDay(wishling.createdAt); dayStart <= todayStart; dayStart = addLocalDays(dayStart, 1)) {
    if (fedDays.has(dayStart)) outcomes.push({ dayStartMs: dayStart, outcome: 'fulfilled' });
    else if (dayStart < todayStart) outcomes.push({ dayStartMs: dayStart, outcome: 'violated' });
  }
  return outcomes;
}

/** When this pet dies (or died) if nothing changes: used to date the pre-written obituary. */
export function projectedDeathAt(wishling: Wishling, simulatedNow: number): number {
  return wishling.diedAt ?? deathTimestamp(wishling, simulatedNow);
}
