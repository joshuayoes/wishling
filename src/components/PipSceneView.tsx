import { Canvas } from '@react-three/fiber';
import {
  type MutableRefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  type GestureResponderEvent,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { type PipLook } from '@/domain/traits';
import { type PipHudSnapshot } from '@/scene/entities/PipEntity';
import { type PipCondition, type SceneCameraMode, type ScenePhase } from '@/scene/pipCondition';
import {
  createInitialOrbitState,
  DEFAULT_ORBIT,
  resetOrbitTarget,
} from '@/scene/orbitState';
import { PipBackyardScene } from '@/scene/PipBackyardScene';
import { isToyDragActive } from '@/scene/yardBridge';
import type { YardHapticKind } from '@/scene/yardInteractionState';

import { PipHud } from './PipHud';

const INITIAL_HUD: PipHudSnapshot = {
  activity: 'watering',
  happiness: 0.78,
  statusLabel: 'Watering sprout',
};

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

type PipSceneViewProps = {
  conditionRef?: MutableRefObject<PipCondition>;
  /** Yard-play haptics, forwarded to native (expo-haptics does nothing inside the WebView). */
  onHaptic?: (kind: YardHapticKind) => void;
  cameraMode?: SceneCameraMode;
  onFps?: (framesPerSecond: number) => void;
  phase?: ScenePhase;
  /** Carter's in-scene HUD (name card, mood bar, drag hint). The app draws its own, so it hides this. */
  showHud?: boolean;
  /**
   * Per-wish look (body hue, leaf colour, spots, size, tilt), from `lookForWish`.
   * Not consumed yet: see the TODO(look) where `PipBackyardScene` is rendered.
   */
  look?: PipLook;
};

export function PipSceneView({
  conditionRef,
  cameraMode,
  onFps,
  phase,
  showHud = true,
  onHaptic,
}: PipSceneViewProps = {}) {
  // Idiomatic React 19 SSR-safe client hydration check (avoids WebGL mounting during Expo web SSR)
  const isClient = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot
  );
  const isCanvasReady = Platform.OS !== 'web' || isClient;

  const [hasRotated, setHasRotated] = useState(false);
  const [hud, setHud] = useState<PipHudSnapshot>(INITIAL_HUD);

  const orbitRef = useRef(createInitialOrbitState());
  const nativeTouchRef = useRef({ lastX: 0, lastY: 0, active: false });
  const webContainerRef = useRef<HTMLDivElement | null>(null);

  const markRotated = useCallback(() => {
    if (!orbitRef.current.hasInteracted) {
      orbitRef.current.hasInteracted = true;
      setHasRotated(true);
    }
  }, []);

  const handleResetCamera = useCallback(() => {
    resetOrbitTarget(orbitRef.current);
    orbitRef.current.hasInteracted = false;
    setHasRotated(false);
  }, []);

  const handleHudUpdate = useCallback((snapshot: PipHudSnapshot) => {
    setHud((prev) => {
      if (
        prev.activity === snapshot.activity &&
        prev.statusLabel === snapshot.statusLabel &&
        Math.abs(prev.happiness - snapshot.happiness) < 0.015
      ) {
        return prev;
      }
      return snapshot;
    });
  }, []);

  // Web click-and-drag, touch-drag, and scroll-wheel zoom attached directly to the viewport container
  useEffect(() => {
    if (Platform.OS !== 'web' || !isCanvasReady) return;
    const el = webContainerRef.current;
    if (!el) return;

    let activePointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let totalDragDist = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      // A finger on Pip or a toy drags that, not the camera (and must keep its pointer capture).
      if (isToyDragActive()) return;
      activePointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      totalDragDist = 0;
      orbitRef.current.isDragging = true;
      el.style.cursor = 'grabbing';
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable on synthetic events
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      if (isToyDragActive()) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      totalDragDist += Math.hypot(dx, dy);

      if (totalDragDist > 3) {
        orbitRef.current.targetAzimuth -= dx * 0.0085;
        orbitRef.current.targetPolar = Math.max(
          DEFAULT_ORBIT.minPolar,
          Math.min(DEFAULT_ORBIT.maxPolar, orbitRef.current.targetPolar - dy * 0.0065)
        );
        markRotated();
      }
    };

    const endDrag = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      orbitRef.current.isDragging = false;
      el.style.cursor = 'grab';
      try {
        if (el.hasPointerCapture(e.pointerId)) {
          el.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const nextZoom = orbitRef.current.targetZoom + e.deltaY * 0.0008;
      orbitRef.current.targetZoom = Math.max(
        DEFAULT_ORBIT.minZoom,
        Math.min(DEFAULT_ORBIT.maxZoom, nextZoom)
      );
      markRotated();
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', endDrag);
      el.removeEventListener('pointercancel', endDrag);
      el.removeEventListener('wheel', onWheel);
    };
  }, [isCanvasReady, markRotated]);

  // Native iOS/Android touch-drag handlers (React Compiler safe)
  const handleNativeMoveShouldSetResponder = useCallback(() => Platform.OS !== 'web', []);

  const handleNativeResponderGrant = useCallback((evt: GestureResponderEvent) => {
    nativeTouchRef.current.lastX = evt.nativeEvent.pageX;
    nativeTouchRef.current.lastY = evt.nativeEvent.pageY;
    nativeTouchRef.current.active = true;
    orbitRef.current.isDragging = true;
  }, []);

  const handleNativeResponderMove = useCallback(
    (evt: GestureResponderEvent) => {
      const x = evt.nativeEvent.pageX;
      const y = evt.nativeEvent.pageY;
      if (!nativeTouchRef.current.active) {
        nativeTouchRef.current.lastX = x;
        nativeTouchRef.current.lastY = y;
        nativeTouchRef.current.active = true;
        return;
      }
      const dx = x - nativeTouchRef.current.lastX;
      const dy = y - nativeTouchRef.current.lastY;
      nativeTouchRef.current.lastX = x;
      nativeTouchRef.current.lastY = y;

      if (Math.abs(dx) + Math.abs(dy) > 1) {
        orbitRef.current.targetAzimuth -= dx * 0.009;
        orbitRef.current.targetPolar = Math.max(
          DEFAULT_ORBIT.minPolar,
          Math.min(DEFAULT_ORBIT.maxPolar, orbitRef.current.targetPolar - dy * 0.007)
        );
        markRotated();
      }
    },
    [markRotated]
  );

  const handleNativeResponderEnd = useCallback(() => {
    nativeTouchRef.current.active = false;
    orbitRef.current.isDragging = false;
  }, []);

  const canvasElement = isCanvasReady ? (
    <Canvas
      camera={{ fov: 42, near: 0.1, far: 100, position: [0.8, 6.2, 11.4] }}
      style={styles.canvas}>
      {/*
        TODO(look): pass the `look` prop (PipSceneViewProps.look) into PipBackyardScene → PipEntity
        and apply it there: tint the body to look.bodyHue, the ears/leaf to look.leafColor, add
        look.spotCount freckles in look.spotColor, scale by look.sizeScale, tilt by look.tilt.
        Left undone so this pass doesn't touch src/scene/** while yard play is being ported.
      */}
      <PipBackyardScene
        orbitRef={orbitRef}
        onHudUpdate={handleHudUpdate}
        conditionRef={conditionRef}
        cameraMode={cameraMode}
        onFps={onFps}
        phase={phase}
        onHaptic={onHaptic}
      />
    </Canvas>
  ) : (
    <View style={styles.loadingFallback}>
      <Text style={styles.loadingText}>Loading Pip&apos;s Yard...</Text>
    </View>
  );

  return (
    <View style={styles.root}>
      {Platform.OS === 'web' ? (
        <div
          ref={webContainerRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            touchAction: 'none',
            userSelect: 'none',
            cursor: 'grab',
            backgroundColor: '#7fb7ff',
          }}>
          {canvasElement}
        </div>
      ) : (
        <View
          style={styles.canvasContainer}
          onMoveShouldSetResponder={handleNativeMoveShouldSetResponder}
          onResponderGrant={handleNativeResponderGrant}
          onResponderMove={handleNativeResponderMove}
          onResponderRelease={handleNativeResponderEnd}
          onResponderTerminate={handleNativeResponderEnd}>
          {canvasElement}
        </View>
      )}

      {showHud && <PipHud hud={hud} hasRotated={hasRotated} onResetCamera={handleResetCamera} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#7fb7ff',
    overflow: 'hidden',
  },
  canvasContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  canvas: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  loadingFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#7fb7ff',
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
});
