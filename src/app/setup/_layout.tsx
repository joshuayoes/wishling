import { handOffCameraShot } from '@/services/stageHandoff';
import { Slot, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PipStage } from '@/components/PipStage';
import { palette, Wordmark } from '@/components/ui';
import { lookForWish } from '@/domain/traits';
import type { SceneCondition } from '@/domain/wishling';
import { useSetupDraftStore } from '@/state/setupDraft';

// Until the root layout lists `setup` instead of `setup/wish|connect|name`, Expo Router warns
// that those names aren't direct children. The screens still route correctly.

const HEALTHY: SceneCondition = { hunger: 0, isDead: false };
/** The yard runs a little under the card so its rounded top corners never show the backdrop. */
const STAGE_HEIGHT_FRACTION = 0.7;


/**
 * One live 3D yard behind all three setup cards, so the WebView loads once and the egg
 * carries across steps. The egg hatches into the pet when the name step appears.
 */
export default function SetupLayout() {
  const pathname = usePathname();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const hatched = pathname.endsWith('/name');
  const intent = useSetupDraftStore((state) => state.intent);
  const goal = useSetupDraftStore((state) => state.goal);
  // The look is only revealed once the wish is entered: the egg on the wish step stays default.
  const look = pathname.endsWith('/wish') ? undefined : lookForWish({ intent, goal });

  // The hatch itself (and its haptics) plays in the 3D scene when the phase flips to 'pet'.
  // Leave a note so the pet screen opens on the same close-up before easing out.
  useEffect(() => {
    if (hatched) handOffCameraShot('closeup');
  }, [hatched]);

  return (
    <View style={styles.root}>
      <View style={[styles.stage, { height: height * STAGE_HEIGHT_FRACTION }]}>
        <PipStage condition={HEALTHY} cameraMode="closeup" phase={hatched ? 'pet' : 'egg'} look={look} />
      </View>
      <Wordmark style={[styles.wordmark, { top: insets.top + 2 }]} />
      {/* Slot, not a native stack: native screens paint an opaque background over the yard. */}
      <Slot />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.sky },
  stage: { position: 'absolute', top: 0, left: 0, right: 0 },
  wordmark: { position: 'absolute' },
});
