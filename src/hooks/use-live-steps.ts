import { useIsFocused } from 'expo-router';
import { Accelerometer, Pedometer } from 'expo-sensors';
import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { createStepDetector, reconcileLiveSteps } from '@/domain/stepDetector';
import type { StepMode } from '@/domain/stepSync';

/** ~50 Hz: enough to resolve each footfall, cheap enough to run while the yard is open. */
const ACCELEROMETER_INTERVAL_MS = 20;

export type LiveStepsDebug = {
  accelerometerSteps: number;
  pedometerSteps: number;
  accelerometerAvailable: boolean | null;
  pedometerAvailable: boolean | null;
  motionGranted: boolean | null;
  listening: boolean;
};

export type LiveSteps = {
  /** Whether live walking counts at all (pedometer mode, or motion access was granted). */
  active: boolean;
  /** Steps walked live during this session (this screen, this simulated day). */
  steps: number;
  debug: LiveStepsDebug;
};

type Options = {
  stepMode: StepMode | null;
  /** False for wishes that aren't about steps, or a dead pet. */
  enabled: boolean;
  /** The simulated day on screen. When it changes (a ⏩ skip), the live count starts over. */
  sessionKey: number;
  /** Called when the accelerometer lands new footfalls (for a haptic tick and a pulse). */
  onStep?: (newSteps: number) => void;
};

/**
 * Live walking, counted the moment each footfall lands. The accelerometer gives instant ticks;
 * the pedometer (batched by iOS every few seconds, but authoritative) corrects the total
 * upward. Both count from when this session started, so walking now always lands on the
 * simulated "today" on screen, never on a real calendar day behind it.
 *
 * Sensors only run while the screen is focused and the app is in the foreground.
 */
export function useLiveSteps({ stepMode, enabled, sessionKey, onStep }: Options): LiveSteps {
  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [motionGranted, setMotionGranted] = useState<boolean | null>(null);
  const [accelerometerAvailable, setAccelerometerAvailable] = useState<boolean | null>(null);
  const [pedometerAvailable, setPedometerAvailable] = useState<boolean | null>(null);
  const [counts, setCounts] = useState({ key: sessionKey, accelerometer: 0, pedometer: 0, shown: 0 });

  const onStepRef = useRef(onStep);
  useEffect(() => {
    onStepRef.current = onStep;
  }, [onStep]);

  // Counts survive pausing (blur, background) within a session, so they live in a ref too;
  // state only mirrors them for rendering, and is ignored once its day is no longer on screen.
  const sessionRef = useRef({ key: sessionKey, accelerometer: 0, pedometer: 0, shown: 0 });
  const [detector] = useState(createStepDetector);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) => setAppActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let cancelled = false;
    Accelerometer.isAvailableAsync()
      .then((available) => !cancelled && setAccelerometerAvailable(available))
      .catch(() => !cancelled && setAccelerometerAvailable(false));
    Pedometer.isAvailableAsync()
      .then(async (available) => {
        if (cancelled) return;
        setPedometerAvailable(available);
        if (!available) return setMotionGranted(false);
        const permission = await Pedometer.getPermissionsAsync();
        if (!cancelled) setMotionGranted(permission.granted);
      })
      .catch(() => {
        if (cancelled) return;
        setPedometerAvailable(false);
        setMotionGranted(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const active = enabled && (stepMode === 'pedometer' || motionGranted === true);
  const listening = active && focused && appActive;

  useEffect(() => {
    if (!listening) return;
    // A new simulated day (a ⏩ skip) starts a fresh session; pausing within a day doesn't.
    if (sessionRef.current.key !== sessionKey) {
      sessionRef.current = { key: sessionKey, accelerometer: 0, pedometer: 0, shown: 0 };
      detector.reset();
    }
    let cancelled = false;
    const session = sessionRef.current;
    const publish = () => {
      if (cancelled || sessionRef.current !== session) return;
      session.shown = reconcileLiveSteps(session.shown, session.accelerometer, session.pedometer);
      setCounts({ ...session });
    };

    let accelerometerSubscription: { remove: () => void } | null = null;
    if (accelerometerAvailable) {
      Accelerometer.setUpdateInterval(ACCELEROMETER_INTERVAL_MS);
      accelerometerSubscription = Accelerometer.addListener((measurement) => {
        // iOS timestamps are seconds since boot; fall back to wall time if missing.
        const t = measurement.timestamp > 0 ? measurement.timestamp * 1000 : Date.now();
        const confirmed = detector.push({ x: measurement.x, y: measurement.y, z: measurement.z, t });
        if (confirmed === 0) return;
        session.accelerometer += confirmed;
        const before = session.shown;
        publish();
        if (session.shown > before) onStepRef.current?.(session.shown - before);
      });
    }

    // watchStepCount counts from when it subscribes, so add on what earlier stretches counted.
    let pedometerSubscription: { remove: () => void } | null = null;
    if (pedometerAvailable && motionGranted !== false) {
      const pedometerOffset = session.pedometer;
      pedometerSubscription = Pedometer.watchStepCount((result) => {
        session.pedometer = pedometerOffset + result.steps;
        publish();
      });
    }

    return () => {
      cancelled = true;
      accelerometerSubscription?.remove();
      pedometerSubscription?.remove();
    };
  }, [listening, sessionKey, detector, accelerometerAvailable, pedometerAvailable, motionGranted]);

  const current = counts.key === sessionKey ? counts : { accelerometer: 0, pedometer: 0, shown: 0 };
  return {
    active,
    steps: active ? current.shown : 0,
    debug: {
      accelerometerSteps: current.accelerometer,
      pedometerSteps: current.pedometer,
      accelerometerAvailable,
      pedometerAvailable,
      motionGranted,
      listening,
    },
  };
}
