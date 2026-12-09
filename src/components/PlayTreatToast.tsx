import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeOut, Keyframe, useReducedMotion } from 'react-native-reanimated';

import { useWishlingStore } from '@/state/wishling';
import { colors, fontFamilies } from '@/theme';

/** How long the "+2 ❤️" stays up before fading. */
const VISIBLE_MS = 1300;

/**
 * "+2 ❤️" when yard play gives Pip a little health. It floats up gently and fades (no bounce);
 * Reduce Motion gets a plain fade. Purely visual: it never takes touches.
 */
export function PlayTreatToast() {
  const lastPlayBonus = useWishlingStore((state) => state.lastPlayBonus);
  const reduceMotion = useReducedMotion();
  // Only treats earned while this screen is up: ignore whatever was there when it mounted.
  const mountedWithIdRef = useRef(lastPlayBonus?.id ?? 0);
  const [shown, setShown] = useState<{ amount: number; id: number } | null>(null);

  useEffect(() => {
    if (!lastPlayBonus || lastPlayBonus.id <= mountedWithIdRef.current) return;
    setShown(lastPlayBonus);
    const timer = setTimeout(() => setShown(null), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [lastPlayBonus]);

  const entering = reduceMotion
    ? undefined
    : new Keyframe({
        0: { opacity: 0, transform: [{ translateY: 10 }] },
        100: { opacity: 1, transform: [{ translateY: -6 }], easing: Easing.out(Easing.cubic) },
      }).duration(320);

  return (
    <View pointerEvents="none" style={styles.layer}>
      {shown && (
        <Animated.View
          key={shown.id}
          entering={entering}
          exiting={FadeOut.duration(260)}
          style={styles.pill}
          accessibilityLiveRegion="polite"
          accessibilityLabel={`Plus ${shown.amount} health from playing`}>
          <Text style={styles.text} maxFontSizeMultiplier={1.3}>
            +{shown.amount} ❤️
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, alignItems: 'center', paddingTop: '34%' },
  pill: {
    backgroundColor: colors.bubble,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    shadowColor: colors.ink,
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  text: { fontFamily: fontFamilies.displaySemiBold, fontSize: 18, color: colors.danger },
});
