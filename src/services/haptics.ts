import * as Haptics from 'expo-haptics';

/**
 * Every haptic pattern in the app, in one place so they're easy to tune on a real phone.
 * selectionAsync() is too faint on device, so taps use real impacts.
 */

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Minimum gap between pantomime step ticks (about 8 per second, so they don't blur). */
export const STEP_TICK_MIN_INTERVAL_MS = 125;

export const haptics = {
  /** Buttons and toggles: skip a day, camera, and so on. */
  tap: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),

  /** The egg hatches: a success buzz, then a heavy thump. */
  hatch: async () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await wait(120);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  },

  /** One pantomime footstep. Callers throttle with STEP_TICK_MIN_INTERVAL_MS. */
  stepTick: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),

  /** Fed: a step goal met or a manual check-in. */
  fed: async () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await wait(100);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
  },

  /** A stop-wish slip. */
  slip: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),

  /** Death: three heavy beats, then the heart stops. */
  heartbeatStop: async () => {
    for (let beat = 0; beat < 3; beat++) {
      if (beat > 0) await wait(150);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
  },
};
