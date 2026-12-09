import * as Haptics from 'expo-haptics';

import type { YardHapticKind } from '@/scene/yardInteractionState';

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

  /** One real footfall while walking. Light, since it fires every step. Callers throttle. */
  liveStep: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),

  /** Fed: a step goal met or a manual check-in. */
  fed: async () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await wait(100);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
  },

  /** A stop-wish slip. */
  slip: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),

  /** Yard moments from the 3D scene: play (lighter than the life beats) and the hatch, synced to its frames. */
  yard: (kind: YardHapticKind) => {
    switch (kind) {
      case 'petTick':
        return void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      case 'tap':
        return void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      case 'ballThrow':
        return void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
      case 'swingPush':
        return void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      case 'appleDrop':
        return void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      case 'pipEats':
        return void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case 'hatchTick':
        return void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      case 'hatchBurst':
        return void haptics.hatch();
      case 'footstepLeft':
      case 'footstepRight':
      case 'moodUp':
      case 'moodDown':
      case 'appleShake':
      case 'gateOpen':
      case 'gateClose':
        // Sound-only moments: no vibration.
        return;
    }
  },

  /** Death: three heavy beats, then the heart stops. */
  heartbeatStop: async () => {
    for (let beat = 0; beat < 3; beat++) {
      if (beat > 0) await wait(150);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
  },
};
