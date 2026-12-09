'use dom';

import { type DOMImperativeFactory, useDOMImperativeHandle } from 'expo/dom';
import { type Ref, useEffect, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PipSceneView } from '@/components/PipSceneView';
import type { PipLook } from '@/domain/traits';
import type { PipCondition, SceneCameraMode, ScenePhase } from '@/scene/pipCondition';
import { setTiltTarget } from '@/scene/tiltBridge';
import type { YardHapticKind, YardPlayKind } from '@/scene/yardInteractionState';

/**
 * Imperative calls from native. `setTilt` runs about 20 times a second while the phone moves,
 * so it goes through the handle (one small injected call) instead of props, which would
 * re-send every prop and re-render the scene tree each time.
 */
export interface PipStageDomHandle extends DOMImperativeFactory {
  /** (azimuth, polar) in radians; bridge values arrive as JSON. */
  setTilt: (...args: Parameters<DOMImperativeFactory[string]>) => void;
}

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
  /** Native action: yard play that earns Pip a small health treat. */
  onPlay?: (kind: YardPlayKind) => Promise<void>;
  /** Open framed as this camera mode, then ease into `cameraMode` (after the hatch). */
  introCameraFrom?: SceneCameraMode;
  dom?: import('expo/dom').DOMProps;
  ref?: Ref<PipStageDomHandle>;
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
  onPlay,
  introCameraFrom,
  ref,
}: PipStageDomProps) {
  useDOMImperativeHandle(
    ref ?? null,
    () => ({
      setTilt: (azimuth, polar) => setTiltTarget(Number(azimuth), Number(polar)),
    }),
    []
  );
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
          onPlay={onPlay ? (kind) => void onPlay(kind) : undefined}
          introCameraFrom={introCameraFrom}
          look={look}
        />
      </div>
    </SafeAreaProvider>
  );
}
