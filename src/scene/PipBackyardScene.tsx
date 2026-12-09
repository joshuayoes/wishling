import { useFrame } from '@react-three/fiber';
import { type MutableRefObject, useRef, useState } from 'react';
import * as THREE from 'three';

import { CameraRig } from './CameraRig';
import { EGG_POSITION, EggEntity } from './entities/EggEntity';
import { createInitialBallState } from './entities/pipAI';
import { PipEntity, type PipHudSnapshot } from './entities/PipEntity';
import { TombstoneEntity } from './entities/TombstoneEntity';
import { CottageHouse } from './environment/CottageHouse';
import { SkyAndMeadow } from './environment/SkyAndMeadow';
import { type PipLook } from '@/domain/traits';

import { BallShadow, BlobShadow, StaticYardShadows } from './environment/SoftShadows';
import { YardProps } from './environment/YardProps';
import { type OrbitControllerState } from './orbitState';
import { HATCH_TIMELINE, hatchHapticsBetween, pipArrivalScale } from './hatchTimeline';
import { FpsProbe, type PipCondition, type SceneCameraMode, type ScenePhase } from './pipCondition';
import { setYardBridge, yardHaptic } from './yardBridge';
import {
  createInitialYardInteractionState,
  playLevelFor,
  type YardHapticKind,
  type YardInteractionState,
  type YardPlayKind,
} from './yardInteractionState';

interface PipBackyardSceneProps {
  orbitRef: MutableRefObject<OrbitControllerState>;
  onHudUpdate?: (snapshot: PipHudSnapshot) => void;
  conditionRef?: MutableRefObject<PipCondition>;
  cameraMode?: SceneCameraMode;
  onFps?: (framesPerSecond: number) => void;
  /** 'egg' shows the unhatched egg instead of Pip (setup flow). */
  phase?: ScenePhase;
  /** Haptics must fire natively: the scene runs in a WebView, where expo-haptics is a no-op. */
  onHaptic?: (kind: YardHapticKind) => void;
  /** Per-wish look for Pip (colours, freckles, size, tilt). Omitted = default Pip. */
  look?: PipLook;
  /** Yard play that earns a health treat, forwarded to native (which decides the bonus). */
  onPlay?: (kind: YardPlayKind) => void;
  /** Start framed as this camera mode and ease into `cameraMode` (the post-hatch hand-off). */
  introCameraFrom?: SceneCameraMode;
}

/** Whether the OS asks for less motion (WKWebView reflects the iOS Reduce Motion setting). */
function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

export function PipBackyardScene({
  orbitRef,
  onHudUpdate,
  conditionRef,
  cameraMode,
  onFps,
  phase = 'pet',
  onHaptic,
  look,
  onPlay,
  introCameraFrom,
}: PipBackyardSceneProps) {
  const ballStateRef = useRef(createInitialBallState());
  // The hatch plays when the phase goes egg → pet in this same scene (setup's name step), so the
  // egg turns into Pip in one continuous shot. Adjusting state during render avoids a frame of
  // Pip without the egg.
  const [previousPhase, setPreviousPhase] = useState(phase);
  const [isHatching, setIsHatching] = useState(false);
  if (phase !== previousPhase) {
    setPreviousPhase(phase);
    setIsHatching(previousPhase === 'egg' && phase === 'pet');
  }
  const [reducedMotion] = useState(prefersReducedMotion);
  const hatchClockRef = useRef<number | null>(null);
  const arrivalRef = useRef(1);
  const isSproutWateredRef = useRef(false);
  const pipFocusRef = useRef(new THREE.Vector3(-0.14, 0.55, 2.18));
  // Shared interaction state: apples, tire swing, gate, petting, and active drag target
  const yardStateRef = useRef(createInitialYardInteractionState());

  return (
    <>
      {/* N64 sky color & soft distance fog */}
      <color attach="background" args={['#7fb7ff']} />
      <fog attach="fog" args={['#9ec8ff', 22, 46]} />

      {/* Sunny afternoon lighting: warm directional sun + sky/grass hemisphere fill */}
      <ambientLight intensity={0.42} color="#fff7e6" />
      <hemisphereLight args={['#a9d2ff', '#6a8f3d', 0.72]} />
      <directionalLight
        position={[7.5, 11.5, 6.2]}
        intensity={1.55}
        color="#fff2d4"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={34}
        shadow-camera-left={-8.5}
        shadow-camera-right={8.5}
        shadow-camera-top={8.5}
        shadow-camera-bottom={-8.5}
        shadow-bias={-0.0005}
      />

      {/* Soft cool rim light from behind-left to pop N64 facets cleanly */}
      <directionalLight position={[-6, 5, -7]} intensity={0.35} color="#b7d4ff" />

      {/* Interactive spherical orbit camera */}
      <CameraRig orbitRef={orbitRef} mode={cameraMode} focusRef={pipFocusRef} introFrom={introCameraFrom} />
      {onFps && <FpsProbe onFps={onFps} />}

      {/* Full 360-degree environment */}
      <SkyAndMeadow />
      <CottageHouse />
      <YardProps
        ballStateRef={ballStateRef}
        isSproutWateredRef={isSproutWateredRef}
        yardStateRef={yardStateRef}
      />
      <StaticYardShadows />
      <BallShadow ballStateRef={ballStateRef} />
      {phase !== 'pet' && (
        // Under the egg's nest stone, and later under the grave.
        <BlobShadow x={EGG_POSITION.x} z={EGG_POSITION.z} width={1.5} depth={1.25} opacity={0.36} />
      )}
      <YardBridgeSync
        conditionRef={conditionRef}
        phase={phase}
        onHaptic={onHaptic}
        onPlay={onPlay}
        yardStateRef={yardStateRef}
      />
      {isHatching && (
        <HatchDirector
          hatchClockRef={hatchClockRef}
          arrivalRef={arrivalRef}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Pip — independent animated wandering pet entity (its egg before hatching, its grave after) */}
      {isHatching && (
        // The bursting egg; its halves stay on the grass by the nest afterwards.
        <EggEntity hatchClockRef={hatchClockRef} reducedMotion={reducedMotion} />
      )}
      {phase === 'egg' ? (
        <EggEntity focusRef={pipFocusRef} />
      ) : phase === 'memorial' ? (
        <TombstoneEntity focusRef={pipFocusRef} />
      ) : (
        <PipEntity
          ballStateRef={ballStateRef}
          isSproutWateredRef={isSproutWateredRef}
          yardStateRef={yardStateRef}
          onHudUpdate={onHudUpdate}
          conditionRef={conditionRef}
          focusRef={pipFocusRef}
          look={look}
          arrivalRef={isHatching ? arrivalRef : undefined}
        />
      )}
    </>
  );
}

/** Keeps the yard bridge's haptic and play sinks and play level in step with Pip's condition every frame. */
function YardBridgeSync({
  conditionRef,
  phase,
  onHaptic,
  onPlay,
  yardStateRef,
}: {
  yardStateRef: MutableRefObject<YardInteractionState>;
  conditionRef?: MutableRefObject<PipCondition>;
  phase: ScenePhase;
  onHaptic?: (kind: YardHapticKind) => void;
  onPlay?: (kind: YardPlayKind) => void;
}) {
  useFrame(() => {
    setYardBridge({
      onHaptic,
      onPlay,
      yardState: yardStateRef.current,
      playLevel: playLevelFor(phase, conditionRef?.current),
    });
  });
  return null;
}

/**
 * Runs the hatch clock: one timeline drives the egg's wobble, crack and burst, Pip's pop-in
 * size, and the haptic beats (a tick per shake, the hatch thump on the burst).
 */
function HatchDirector({
  hatchClockRef,
  arrivalRef,
  reducedMotion,
}: {
  hatchClockRef: MutableRefObject<number | null>;
  arrivalRef: MutableRefObject<number>;
  reducedMotion: boolean;
}) {
  const startedAtRef = useRef<number | null>(null);
  useFrame(({ clock }) => {
    const now = clock.getElapsedTime();
    if (startedAtRef.current === null) {
      startedAtRef.current = now;
      hatchClockRef.current = 0;
      arrivalRef.current = pipArrivalScale(0, reducedMotion);
      for (const beat of hatchHapticsBetween(-1, 0, reducedMotion)) yardHaptic(beat);
      return;
    }
    const previousT = hatchClockRef.current ?? 0;
    // Hold the clock at the end so the shell halves stay put by the nest.
    const t = Math.min(now - startedAtRef.current, HATCH_TIMELINE.doneAt);
    hatchClockRef.current = t;
    arrivalRef.current = t >= HATCH_TIMELINE.doneAt ? 1 : pipArrivalScale(t, reducedMotion);
    for (const beat of hatchHapticsBetween(previousT, t, reducedMotion)) yardHaptic(beat);
  });
  return null;
}
