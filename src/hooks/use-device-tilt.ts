import { DeviceMotion } from 'expo-sensors';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';

import { createTiltFilter, quantizeTilt, type TiltOffset, ZERO_TILT } from '@/domain/tilt';

/** DeviceMotion sample rate (Carter's 33 ms). */
const SAMPLE_INTERVAL_MS = 33;
/** At most this often across the WebView bridge; the camera eases between updates. */
const SEND_INTERVAL_MS = 50;

/**
 * Tilt-to-look-around (Carter's idea, ae2b878): native DeviceMotion → baseline, deadzone,
 * smoothing (src/domain/tilt) → `onTilt` about 20 times a second while the phone moves,
 * nothing while it's still.
 *
 * Runs only while `enabled`, the screen is focused, the app is active and Reduce Motion is off.
 * When it stops, it sends one zero so the camera settles back to its normal framing.
 * Changing `rebaselineKey` makes however the phone is held right now the new neutral.
 * expo-sensors is already in the dev client and iOS doesn't prompt for DeviceMotion.
 */
export function useDeviceTilt(
  enabled: boolean,
  rebaselineKey: string,
  onTilt: (offset: TiltOffset) => void
): void {
  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [reduceMotion, setReduceMotion] = useState(false);
  const filterRef = useRef(createTiltFilter());
  const onTiltRef = useRef(onTilt);
  useEffect(() => {
    onTiltRef.current = onTilt;
  }, [onTilt]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) =>
      setAppActive(state === 'active')
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (!cancelled) setReduceMotion(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, []);

  const active = enabled && focused && appActive && !reduceMotion;

  useEffect(() => {
    // New key (camera toggle) or a fresh start (focus regained): re-centre on the current pose.
    filterRef.current.rebaseline();
  }, [rebaselineKey, active]);

  useEffect(() => {
    if (!active) {
      onTiltRef.current(ZERO_TILT);
      return;
    }
    let cancelled = false;
    let subscription: { remove: () => void } | null = null;
    let lastSent: TiltOffset = ZERO_TILT;
    let lastSentAt = 0;

    DeviceMotion.isAvailableAsync()
      .then((available) => {
        if (cancelled || !available) return;
        DeviceMotion.setUpdateInterval(SAMPLE_INTERVAL_MS);
        subscription = DeviceMotion.addListener((data) => {
          const rotation = data.rotation;
          if (!rotation || typeof rotation.gamma !== 'number' || typeof rotation.beta !== 'number') return;
          const offset = quantizeTilt(filterRef.current.push({ gamma: rotation.gamma, beta: rotation.beta }));
          const now = Date.now();
          if (now - lastSentAt < SEND_INTERVAL_MS) return;
          if (offset.azimuth === lastSent.azimuth && offset.polar === lastSent.polar) return;
          lastSent = offset;
          lastSentAt = now;
          onTiltRef.current(offset);
        });
      })
      .catch(() => {
        // No motion hardware (e.g. Simulator): tilt simply stays off.
      });

    return () => {
      cancelled = true;
      subscription?.remove();
      onTiltRef.current(ZERO_TILT);
    };
  }, [active]);
}
