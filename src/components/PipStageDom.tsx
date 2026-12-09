'use dom';

import { useEffect, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PipSceneView } from '@/components/PipSceneView';
import type { PipLook } from '@/domain/traits';
import type { PipCondition, SceneCameraMode, ScenePhase } from '@/scene/pipCondition';
import type { YardHapticKind } from '@/scene/yardInteractionState';

type PipStageDomProps = {
  hunger: number;
  isDead: boolean;
  cameraMode: SceneCameraMode;
  phase: ScenePhase;
  showHud: boolean;
  /** Native safe-area insets; the WebView can't read them itself. */
  safeTop: number;
  safeBottom: number;
  /** Per-wish look; a plain object, so it serializes across the DOM bridge. */
  look?: PipLook;
  /** Native action: called about once a second with the WebView's render rate. */
  onFps?: (framesPerSecond: number) => Promise<void>;
  /** Native action: yard-play haptics (expo-haptics is a no-op inside the WebView). */
  onHaptic?: (kind: YardHapticKind) => Promise<void>;
  dom?: import('expo/dom').DOMProps;
};

/**
 * Runs Carter's three.js / r3f backyard in a WebView (Expo DOM component).
 * Browser WebGL renders on the iOS Simulator, which native expo-gl does not.
 * Props cross an async bridge; the scene reads them through a ref so a prop change
 * never remounts the Canvas.
 */
export default function PipStageDom({
  hunger,
  isDead,
  cameraMode,
  phase,
  showHud,
  safeTop,
  safeBottom,
  look,
  onFps,
  onHaptic,
}: PipStageDomProps) {
  const conditionRef = useRef<PipCondition>({ hunger, isDead });
  useEffect(() => {
    conditionRef.current = { hunger, isDead };
  }, [hunger, isDead]);
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 0, height: 0 },
        insets: { top: safeTop, bottom: safeBottom, left: 0, right: 0 },
      }}>
      <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#7fb7ff' }}>
        <PipSceneView
          conditionRef={conditionRef}
          cameraMode={cameraMode}
          onFps={onFps}
          phase={phase}
          showHud={showHud}
          onHaptic={onHaptic ? (kind) => void onHaptic(kind) : undefined}
          look={look}
        />
      </div>
    </SafeAreaProvider>
  );
}
