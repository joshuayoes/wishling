import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WelcomeSky } from './WelcomeSky';

const artwork = require('../../assets/images/garden-welcome.jpg');
const greeting = require('../../assets/images/welcome/pip-greeting.webp');
const aspect = 852 / 1846;
const easeOut = Easing.bezier(0.23, 1, 0.32, 1);

type GardenWelcomeProps = {
  opening: boolean;
  onStart: () => void;
  /** Called if the poster can't load, so the caller can skip the welcome instead of stalling. */
  onUnavailable?: () => void;
};

export function GardenWelcome({ opening, onStart, onUnavailable }: GardenWelcomeProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [imageState, setImageState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const initialReduced = useReducedMotion();
  const [reduced, setReduced] = useState(initialReduced);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    const state = AppState.addEventListener('change', value => setForeground(value === 'active'));
    return () => { preference.remove(); state.remove(); };
  }, []);
  // Keep the server-rendered and first native frame at rest. Only opt into
  // the entrance once the picture is ready and motion is permitted.
  const arrival = useSharedValue(1);
  const wide = width / height > 0.58;
  const posterWidth = wide ? height * aspect : width;
  const fit = wide || width / height < 0.41 ? Math.min : Math.max;
  const artScale = fit(posterWidth / 852, height / 1846);

  useEffect(() => {
    if (imageState === 'loading') return;
    void SplashScreen.hideAsync().catch(() => {});
    if (reduced) {
      arrival.set(1);
    } else {
      arrival.set(0);
      arrival.set(withTiming(1, { duration: 650, easing: easeOut }));
    }
  }, [imageState, reduced, arrival]);

  const actionStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: reduced ? 0 : (1 - arrival.get()) * 8 }],
  }));

  return (
    <View style={styles.screen} testID="garden-welcome">
      {wide && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
          <Image source={artwork} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={28} />
          <View style={styles.shade} />
        </View>
      )}
      <View style={[styles.poster, { width: posterWidth }]}>
        <View style={{ position: 'absolute', width: 852 * artScale, height: 1846 * artScale,
          left: (posterWidth - 852 * artScale) / 2, top: (height - 1846 * artScale) / 2 }}>
          <Image
            source={artwork}
            style={StyleSheet.absoluteFill}
            contentFit="fill"
            accessibilityLabel="Wishling. Pip welcomes you at the garden gate."
            accessible
            onLoad={() => setImageState('ready')}
            onError={() => {
              setImageState('failed');
              onUnavailable?.();
            }}
          />
          {!reduced && foreground && imageState === 'ready' && (
            <>
              <WelcomeSky scale={artScale} />
              {/* This looping crop replaces only Pip’s raised paw and winking eye.
                  Its resting pose matches the intact poster underneath. */}
              <Image testID="welcome-pip" source={greeting} accessible={false} pointerEvents="none"
                contentFit="fill" useAppleWebpCodec={false}
                style={{ position: 'absolute', left: 440 * artScale, top: 1177 * artScale,
                  width: 190 * artScale, height: 145 * artScale }} />
            </>
          )}
          {imageState === 'failed' && <Text accessibilityRole="header" style={styles.title}>Wishling</Text>}
        </View>
      </View>
      <Animated.View style={[styles.action, { bottom: Math.max(insets.bottom + 10, height * 0.036) }, actionStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Enter Pip’s yard"
          accessibilityState={{ disabled: opening, busy: opening }}
          disabled={opening}
          onPress={onStart}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
          <Text style={styles.buttonText} accessibilityLiveRegion="polite">
            {opening ? 'Opening the gate…' : 'Start'}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, alignItems: 'center', backgroundColor: '#5087f6', overflow: 'hidden' },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20, 44, 39, 0.55)' },
  poster: { height: '100%', overflow: 'hidden', backgroundColor: '#5087f6' },
  title: { marginTop: '28%', alignSelf: 'center', fontSize: 48, fontWeight: '900', color: '#fff4d5' },
  action: { position: 'absolute', alignItems: 'center', maxWidth: '92%' },
  button: {
    minHeight: 54, minWidth: 150, paddingHorizontal: 32, paddingVertical: 9,
    alignItems: 'center', justifyContent: 'center', borderRadius: 28,
    borderWidth: 2, borderBottomWidth: 5, borderColor: '#294e30', backgroundColor: '#fff1cd',
  },
  pressed: { backgroundColor: '#f1dfab', transform: [{ scale: 0.97 }] },
  buttonText: { fontSize: 22, fontWeight: '800', color: '#294e30', textAlign: 'center' },
});
