import * as Haptics from 'expo-haptics';
import { Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { LogBox, StyleSheet, useWindowDimensions, View } from 'react-native';

import { PipStage } from '@/components/PipStage';
import { palette } from '@/components/ui';
import type { SceneCondition } from '@/domain/wishling';

// Until the root layout lists `setup` instead of `setup/wish|connect|name`, Expo Router warns
// that those names aren't direct children. The screens still route correctly.
LogBox.ignoreLogs(['No route named "setup/']);

const HEALTHY: SceneCondition = { hunger: 0, isDead: false };

/**
 * One live 3D yard behind all three setup cards, so the WebView loads once and the egg
 * carries across steps. The egg hatches into the pet when the name step appears.
 */
export default function SetupLayout() {
  const pathname = usePathname();
  const { height } = useWindowDimensions();
  const hatched = pathname.endsWith('/name');

  useEffect(() => {
    if (hatched) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [hatched]);

  return (
    <View style={styles.root}>
      <View style={[styles.stage, { height: height * 0.62 }]}>
        <PipStage condition={HEALTHY} cameraMode="pip" phase={hatched ? 'pet' : 'egg'} />
      </View>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.sky },
  stage: { position: 'absolute', top: 0, left: 0, right: 0 },
});
