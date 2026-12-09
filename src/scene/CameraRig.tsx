import { useFrame, useThree } from '@react-three/fiber';
import { type MutableRefObject, useRef } from 'react';
import * as THREE from 'three';

import { DEFAULT_ORBIT, type OrbitControllerState } from './orbitState';
import { type SceneCameraMode } from './pipCondition';
import { getTiltTarget } from './tiltBridge';
import { isToyDragActive } from './yardBridge';

interface CameraRigProps {
  orbitRef: MutableRefObject<OrbitControllerState>;
  /** 'yard' frames the whole diorama (Carter's original); 'pip' follows Pip up close. */
  mode?: SceneCameraMode;
  focusRef?: MutableRefObject<THREE.Vector3>;
}

const YARD_LOOK_TARGET = new THREE.Vector3(0.05, 1.55, 0.3);

export function CameraRig({ orbitRef, mode = 'yard', focusRef }: CameraRigProps) {
  const { camera, size } = useThree();
  const initializedRef = useRef(false);
  const lookTargetRef = useRef(YARD_LOOK_TARGET.clone());
  const baseRadiusRef = useRef<number | null>(null);

  useFrame((_, delta) => {
    const orbit = orbitRef.current;
    const aspect = size.width / Math.max(1, size.height);
    const isFollowingPip = mode === 'pip' && focusRef !== undefined;

    // Responsive base distance: frames the full cottage roof, sky cloud, apple tree,
    // strawberry bed, picket fence, gate, and sidewalk on iPhone 17 portrait AND widescreen desktop.
    const yardRadius = aspect < 0.6 ? 16.8 : aspect < 0.85 ? 14.5 : aspect < 1.2 ? 12.4 : 11.4;
    // Close-up: Pip fills roughly a third of a portrait screen.
    const pipRadius = aspect < 0.6 ? 5.2 : 4.4;
    const targetRadius = isFollowingPip ? pipRadius : yardRadius;
    const targetLook = isFollowingPip ? focusRef.current : YARD_LOOK_TARGET;

    if (!initializedRef.current || baseRadiusRef.current === null) {
      orbit.currentAzimuth = orbit.targetAzimuth;
      orbit.currentPolar = orbit.targetPolar;
      orbit.currentZoom = orbit.targetZoom;
      baseRadiusRef.current = targetRadius;
      lookTargetRef.current.copy(targetLook);
      initializedRef.current = true;
    } else {
      const damping = 1 - Math.exp(-Math.min(delta, 0.05) * 12);
      const travelDamping = 1 - Math.exp(-Math.min(delta, 0.05) * 3);
      orbit.currentAzimuth += (orbit.targetAzimuth - orbit.currentAzimuth) * damping;
      orbit.currentPolar += (orbit.targetPolar - orbit.currentPolar) * damping;
      orbit.currentZoom += (orbit.targetZoom - orbit.currentZoom) * damping;
      baseRadiusRef.current += (targetRadius - baseRadiusRef.current) * travelDamping;
      lookTargetRef.current.lerp(targetLook, travelDamping);
    }

    // Device tilt adds a small look-around on top of the orbit. Hold it still while a toy is
    // held, so the thing under your finger doesn't slide away.
    if (!isToyDragActive()) {
      const tilt = getTiltTarget();
      const tiltDamping = 1 - Math.exp(-Math.min(delta, 0.05) * 8);
      orbit.tiltAzimuth += (tilt.azimuth - orbit.tiltAzimuth) * tiltDamping;
      orbit.tiltPolar += (tilt.polar - orbit.tiltPolar) * tiltDamping;
    }
    const azimuth = orbit.currentAzimuth + orbit.tiltAzimuth;
    const polar = Math.max(DEFAULT_ORBIT.minPolar, Math.min(DEFAULT_ORBIT.maxPolar, orbit.currentPolar + orbit.tiltPolar));

    const lookTarget = lookTargetRef.current;
    const radius = baseRadiusRef.current * orbit.currentZoom;
    const sinPhi = Math.sin(polar);
    const cosPhi = Math.cos(polar);
    const sinTheta = Math.sin(azimuth);
    const cosTheta = Math.cos(azimuth);

    camera.position.set(
      lookTarget.x + radius * sinPhi * sinTheta,
      lookTarget.y + radius * cosPhi,
      lookTarget.z + radius * sinPhi * cosTheta
    );
    camera.lookAt(lookTarget);
  });

  return null;
}
