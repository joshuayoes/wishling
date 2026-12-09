import { useCallback, useRef } from 'react';
import { LogBox, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { TiltOffset } from '@/domain/tilt';
import type { PipLook } from '@/domain/traits';
import { useDeviceTilt } from '@/hooks/use-device-tilt';
import type { SceneCondition } from '@/domain/wishling';
import type { SceneCameraMode, ScenePhase } from '@/scene/pipCondition';
import type { YardHapticKind } from '@/scene/yardInteractionState';
import { haptics } from '@/services/haptics';

import PipStageDom, { type PipStageDomHandle } from './PipStageDom';

// Expo's DOM wrapper pushes props with injectJavaScript before the native DomWebView is
// attached; that first call rejects, and the props are re-sent on load. Harmless race.
LogBox.ignoreLogs(["Unable to find the 'DomWebView' view"]);

export type PipStageProps = {
  condition: SceneCondition;
  cameraMode: SceneCameraMode;
  /** 'egg' during setup; defaults to 'pet'. */
  phase?: ScenePhase;
  /** Carter's in-scene HUD. Off by default: the app draws its own name badge and stats. */
  showHud?: boolean;
  /** Per-wish look from `lookForWish`. Omitted = Pip's default look. */
  look?: PipLook;
  /**
   * Tilt the phone to look around the yard. Off by default (setup, the hatch); the pet screen
   * turns it on while Pip is alive and not falling. Re-centres whenever the camera mode changes.
   */
  tiltEnabled?: boolean;
  /** Spike instrumentation only. */
  onFps?: (framesPerSecond: number) => void;
};

/**
 * The only API the app uses to show Pip. Today it renders the 3D backyard in a DOM
 * component; swap the body for a 2D diorama or a native renderer without touching callers.
 */
export function PipStage({
  condition,
  cameraMode,
  phase = 'pet',
  showHud = false,
  look,
  tiltEnabled = false,
  onFps,
}: PipStageProps) {
  const insets = useSafeAreaInsets();
  const domRef = useRef<PipStageDomHandle>(null);
  const sendTilt = useCallback((offset: TiltOffset) => {
    // The handle's methods only exist once the WebView has loaded and registered them; until
    // then drop the update (the scene starts at zero tilt anyway).
    const setTilt = domRef.current?.setTilt;
    if (typeof setTilt === 'function') setTilt(offset.azimuth, offset.polar);
  }, []);
  useDeviceTilt(tiltEnabled && phase === 'pet', `${cameraMode}:${phase}`, sendTilt);
  return (
    <View style={styles.stage}>
      <PipStageDom
        ref={domRef}
        hunger={condition.hunger}
        isDead={condition.isDead}
        cameraMode={cameraMode}
        phase={phase}
        showHud={showHud}
        safeTop={insets.top}
        safeBottom={insets.bottom}
        look={look}
        onFps={onFps ? async (framesPerSecond: number) => onFps(framesPerSecond) : undefined}
        onHaptic={async (kind: YardHapticKind) => haptics.yard(kind)}
        dom={{
          style: styles.webView,
          scrollEnabled: false,
          bounces: false,
          matchContents: false,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: '#7fb7ff' },
  webView: { flex: 1, backgroundColor: '#7fb7ff' },
});
