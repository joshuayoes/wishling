import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { WelcomeGate } from '@/components/WelcomeGate';
import { DeathWatcher } from '@/services/DeathWatcher';
import { appFontMap } from '@/theme';

SplashScreen.preventAutoHideAsync();

// TimeSkipPill overlay and the notification handler mount here too (build steps 4–6).
export default function RootLayout() {
  // Fredoka loads at runtime (no config plugin, so no native rebuild). Keep the splash up
  // until it's ready; on a load error, fall back to the system face rather than hang.
  const [fontsLoaded, fontError] = useFonts(appFontMap);
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="setup" />
        <Stack.Screen name="pet/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen
          name="funeral/[id]"
          options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
        />
      </Stack>
      <DeathWatcher />
      <WelcomeGate />
    </GestureHandlerRootView>
  );
}
