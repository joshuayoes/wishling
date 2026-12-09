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
 * - pedometer: Core Motion for the *real* calendar day, live-updated. After a time-skip the
 *   simulated day no longer matches, so callers must not auto-feed from it.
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
    const realDayStart = startOfLocalDay(Date.now());
    let baseline = 0;
    Pedometer.getStepCountAsync(new Date(realDayStart), new Date())
      .then((result) => {
        if (cancelled) return;
        baseline = result.steps;
        setCount({ dayStartMs: realDayStart, steps: result.steps });
      })
      .catch(() => {
        // No history (e.g. permission revoked); the live watcher below still counts from now.
      });
    // watchStepCount reports steps since subscribing, so add them to today's baseline.
    const subscription = Pedometer.watchStepCount((result) => {
      if (!cancelled) setCount({ dayStartMs: realDayStart, steps: baseline + result.steps });
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [stepMode]);

  return count;
}
