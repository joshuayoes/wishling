import { StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useDeathBeatStore } from '@/state/deathBeat';

/** How long the dusk takes to fall over the yard, and to lift off the grave. */
export const GRAVE_VEIL_IN_MS = 500;
export const GRAVE_VEIL_OUT_MS = 900;

/**
 * A soft dusk over the yard while fallen Pip is swapped for the headstone, so the grave fades in
 * rather than popping. Only a fade, so it's fine under Reduce Motion.
 */
export function GraveVeil() {
  const veiled = useDeathBeatStore((state) => state.veiled);
  if (!veiled) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(GRAVE_VEIL_IN_MS)}
      exiting={FadeOut.duration(GRAVE_VEIL_OUT_MS)}
      style={styles.veil}
      pointerEvents="auto"
      accessibilityElementsHidden
    />
  );
}

const styles = StyleSheet.create({
  veil: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(31, 27, 22, 0.82)' },
});
