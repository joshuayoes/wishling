import { Pedometer } from 'expo-sensors';
import { useEffect, useState } from 'react';

import { createSimulatedStepSource } from '@/domain/steps';
import { createDemoStepScript, type StepMode } from '@/domain/stepSync';
import { addLocalDays, startOfLocalDay } from '@/domain/time';

/**
 * Steps for the current (simulated) day.
 * - demo: the scripted step source, keyed by simulated day.
 * - pedometer: Core Motion for the real calendar day, live-updated. The real pedometer can't
 *   see simulated days, so after a time-skip it still reports the real today.
 */
export function useTodaySteps(stepMode: StepMode | null, createdAt: number | null, simulatedNow: number): number {
  const [steps, setSteps] = useState(0);
  const simulatedDayStart = startOfLocalDay(simulatedNow);

  useEffect(() => {
    if (stepMode !== 'demo' || createdAt === null) return;
    let cancelled = false;
    const source = createSimulatedStepSource(createDemoStepScript(createdAt));
    source.getStepsForDay(simulatedDayStart, addLocalDays(simulatedDayStart, 1)).then((count) => {
      if (!cancelled) setSteps(count);
    });
    return () => {
      cancelled = true;
    };
  }, [stepMode, createdAt, simulatedDayStart]);

  useEffect(() => {
    if (stepMode !== 'pedometer') return;
    let cancelled = false;
    const dayStart = new Date(startOfLocalDay(Date.now()));
    let baseline = 0;
    Pedometer.getStepCountAsync(dayStart, new Date())
      .then((result) => {
        if (cancelled) return;
        baseline = result.steps;
        setSteps(result.steps);
      })
      .catch(() => {
        // No history (e.g. permission revoked); the live watcher below still counts from now.
      });
    // watchStepCount reports steps since subscribing, so add them to today's baseline.
    const subscription = Pedometer.watchStepCount((result) => {
      if (!cancelled) setSteps(baseline + result.steps);
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [stepMode]);

  return steps;
}
