import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DeathWatcher } from '@/services/DeathWatcher';

SplashScreen.preventAutoHideAsync();

// TimeSkipPill overlay and the notification handler mount here too (build steps 4–6).
export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="setup/wish" />
        <Stack.Screen name="setup/connect" />
        <Stack.Screen name="setup/name" />
        <Stack.Screen name="pet/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen
          name="funeral/[id]"
          options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
        />
      </Stack>
      <DeathWatcher />
    </GestureHandlerRootView>
  );
}
