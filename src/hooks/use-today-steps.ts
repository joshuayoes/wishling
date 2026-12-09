import { Pedometer } from 'expo-sensors';
import { useEffect, useState } from 'react';

import { createSimulatedStepSource } from '@/domain/steps';
import { createDemoStepScript, type StepMode } from '@/domain/stepSync';
import { addLocalDays, startOfLocalDay } from '@/domain/time';

export type DayStepCount = {
  /** Local-day start these steps belong to. Callers must check it matches the day they mean. */
  dayStartMs: number;
  steps: number;
};

/**
 * Steps for the current day, tagged with the day they were counted for.
 * - demo: the scripted step source, keyed by the *simulated* day.
 * - pedometer: Core Motion history for the *real* calendar day, read once (live walking comes
 *   from useLiveSteps). After a time-skip the simulated day no longer matches, so callers
 *   must ignore it rather than back-date real steps onto a skipped day.
 * Returns null until the first count for the requested day arrives (never a stale day's count).
 */
export function useTodaySteps(
  stepMode: StepMode | null,
  createdAt: number | null,
  simulatedNow: number
): DayStepCount | null {
  const [count, setCount] = useState<DayStepCount | null>(null);
  const simulatedDayStart = startOfLocalDay(simulatedNow);

  useEffect(() => {
    if (stepMode !== 'demo' || createdAt === null) return;
    let cancelled = false;
    const source = createSimulatedStepSource(createDemoStepScript(createdAt));
    source.getStepsForDay(simulatedDayStart, addLocalDays(simulatedDayStart, 1)).then((steps) => {
      if (!cancelled) setCount({ dayStartMs: simulatedDayStart, steps });
    });
    return () => {
      cancelled = true;
    };
  }, [stepMode, createdAt, simulatedDayStart]);

  useEffect(() => {
    if (stepMode !== 'pedometer') return;
    let cancelled = false;
    // History only: steps already walked earlier on the real calendar day. Live walking is
    // counted by useLiveSteps, which adds onto whatever day is on screen.
    const realDayStart = startOfLocalDay(Date.now());
    Pedometer.getStepCountAsync(new Date(realDayStart), new Date())
      .then((result) => {
        if (!cancelled) setCount({ dayStartMs: realDayStart, steps: result.steps });
      })
      .catch(() => {
        // No history (e.g. permission revoked); live walking still counts.
      });
    return () => {
      cancelled = true;
    };
  }, [stepMode]);

  return count;
}
