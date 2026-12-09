import { type MutableRefObject, useRef } from 'react';
import * as THREE from 'three';

import { CameraRig } from './CameraRig';
import { EggEntity } from './entities/EggEntity';
import { createInitialBallState } from './entities/pipAI';
import { PipEntity, type PipHudSnapshot } from './entities/PipEntity';
import { TombstoneEntity } from './entities/TombstoneEntity';
import { CottageHouse } from './environment/CottageHouse';
import { SkyAndMeadow } from './environment/SkyAndMeadow';
import { YardProps } from './environment/YardProps';
import { type OrbitControllerState } from './orbitState';
import { FpsProbe, type PipCondition, type SceneCameraMode, type ScenePhase } from './pipCondition';

interface PipBackyardSceneProps {
  orbitRef: MutableRefObject<OrbitControllerState>;
  onHudUpdate?: (snapshot: PipHudSnapshot) => void;
  conditionRef?: MutableRefObject<PipCondition>;
  cameraMode?: SceneCameraMode;
  onFps?: (framesPerSecond: number) => void;
  /** 'egg' shows the unhatched egg instead of Pip (setup flow). */
  phase?: ScenePhase;
}

export function PipBackyardScene({
  orbitRef,
  onHudUpdate,
  conditionRef,
  cameraMode,
  onFps,
  phase = 'pet',
}: PipBackyardSceneProps) {
  const ballStateRef = useRef(createInitialBallState());
  const isSproutWateredRef = useRef(false);
  const pipFocusRef = useRef(new THREE.Vector3(-0.14, 0.55, 2.18));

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
      <CameraRig orbitRef={orbitRef} mode={cameraMode} focusRef={pipFocusRef} />
      {onFps && <FpsProbe onFps={onFps} />}

      {/* Full 360-degree environment */}
      <SkyAndMeadow />
      <CottageHouse />
      <YardProps ballStateRef={ballStateRef} isSproutWateredRef={isSproutWateredRef} />

      {/* Pip — independent animated wandering pet entity (its egg before hatching, its grave after) */}
      {phase === 'egg' ? (
        <EggEntity focusRef={pipFocusRef} />
      ) : phase === 'memorial' ? (
        <TombstoneEntity focusRef={pipFocusRef} />
      ) : (
        <PipEntity
          ballStateRef={ballStateRef}
          isSproutWateredRef={isSproutWateredRef}
          onHudUpdate={onHudUpdate}
          conditionRef={conditionRef}
          focusRef={pipFocusRef}
        />
      )}
    </>
  );
}
