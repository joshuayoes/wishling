import { useFrame, useThree } from '@react-three/fiber';
import { type MutableRefObject, useRef } from 'react';
import * as THREE from 'three';

import { DEFAULT_ORBIT, type OrbitControllerState } from './orbitState';
import { type SceneCameraMode } from './pipCondition';
import { getTiltTarget } from './tiltBridge';
import { isToyDragActive } from './yardBridge';

interface CameraRigProps {
  orbitRef: MutableRefObject<OrbitControllerState>;
  /** 'yard' frames the whole diorama (Carter's original); 'pip' follows Pip; 'closeup' frames the egg/Pip mid-distance. */
  mode?: SceneCameraMode;
  focusRef?: MutableRefObject<THREE.Vector3>;
  /**
   * Start framed as this mode, then ease to `mode` once (about 1 s, ease-in-out, no overshoot).
   * Used when the pet screen opens right after the hatch, so the shot continues from setup's close-up.
   */
  introFrom?: SceneCameraMode;
}

const YARD_LOOK_TARGET = new THREE.Vector3(0.05, 1.55, 0.3);

/** How long the one-off intro shot takes to ease into the screen's own camera mode. */
const INTRO_SECONDS = 1.0;

/**
 * Close-up shot. Steeper than the orbit's default angle so the line of sight passes over the
 * front fence and gate (fence at z = 4, about 1.1 tall; the nest is at z ≈ 2.2), and lifted so
 * the subject sits in the part of the stage a bottom card doesn't cover.
 */
const CLOSEUP_POLAR_TILT = 0.24;
/** Fraction of the stage height to raise the subject by (setup's card covers the lower ~30% of the stage). */
const CLOSEUP_LIFT = 0.14;
/** Aim a little below Pip's middle, so the nest and shell halves stay in the shot. */
const CLOSEUP_AIM_DROP = 0.12;

type Shot = { radius: number; look: THREE.Vector3; polarTilt: number; lift: number };

function shotFor(mode: SceneCameraMode, aspect: number, focus: THREE.Vector3 | undefined, out: Shot): Shot {
  // Responsive base distance: frames the full cottage roof, sky cloud, apple tree,
  // strawberry bed, picket fence, gate, and sidewalk on iPhone 17 portrait AND widescreen desktop.
  const yardRadius = aspect < 0.6 ? 16.8 : aspect < 0.85 ? 14.5 : aspect < 1.2 ? 12.4 : 11.4;
  if (mode === 'closeup' && focus) {
    out.radius = aspect < 0.6 ? 3.7 : aspect < 0.85 ? 3.3 : 3.0;
    out.look.set(focus.x, focus.y - CLOSEUP_AIM_DROP, focus.z);
    out.polarTilt = CLOSEUP_POLAR_TILT;
    out.lift = CLOSEUP_LIFT;
  } else if (mode === 'pip' && focus) {
    // Pip fills roughly a third of a portrait screen.
    out.radius = aspect < 0.6 ? 5.2 : 4.4;
    out.look.copy(focus);
    out.polarTilt = 0;
    out.lift = 0;
  } else {
    out.radius = yardRadius;
    out.look.copy(YARD_LOOK_TARGET);
    out.polarTilt = 0;
    out.lift = 0;
  }
  return out;
}

const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

function createShot(): Shot {
  return { radius: 0, look: new THREE.Vector3(), polarTilt: 0, lift: 0 };
}

export function CameraRig({ orbitRef, mode = 'yard', focusRef, introFrom }: CameraRigProps) {
  const { camera, size } = useThree();
  const initializedRef = useRef(false);
  const currentRef = useRef<Shot>(createShot());
  const targetRef = useRef<Shot>(createShot());
  const introRef = useRef<{ from: Shot; elapsed: number } | null>(null);

  useFrame((_, delta) => {
    const orbit = orbitRef.current;
    const aspect = size.width / Math.max(1, size.height);
    const target = shotFor(mode, aspect, focusRef?.current, targetRef.current);
    const current = currentRef.current;

    if (!initializedRef.current) {
      orbit.currentAzimuth = orbit.targetAzimuth;
      orbit.currentPolar = orbit.targetPolar;
      orbit.currentZoom = orbit.targetZoom;
      if (introFrom && introFrom !== mode) {
        introRef.current = { from: shotFor(introFrom, aspect, focusRef?.current, createShot()), elapsed: 0 };
      }
      const start = introRef.current?.from ?? target;
      current.radius = start.radius;
      current.look.copy(start.look);
      current.polarTilt = start.polarTilt;
      current.lift = start.lift;
      initializedRef.current = true;
    } else {
      const damping = 1 - Math.exp(-Math.min(delta, 0.05) * 12);
      orbit.currentAzimuth += (orbit.targetAzimuth - orbit.currentAzimuth) * damping;
      orbit.currentPolar += (orbit.targetPolar - orbit.currentPolar) * damping;
      orbit.currentZoom += (orbit.targetZoom - orbit.currentZoom) * damping;

      const intro = introRef.current;
      if (intro) {
        // A timed ease-in-out from the hand-off shot: no exponential tail, no overshoot.
        intro.elapsed += Math.min(delta, 0.05);
        const blend = easeInOutCubic(Math.min(1, intro.elapsed / INTRO_SECONDS));
        current.radius = THREE.MathUtils.lerp(intro.from.radius, target.radius, blend);
        current.look.lerpVectors(intro.from.look, target.look, blend);
        current.polarTilt = THREE.MathUtils.lerp(intro.from.polarTilt, target.polarTilt, blend);
        current.lift = THREE.MathUtils.lerp(intro.from.lift, target.lift, blend);
        if (blend >= 1) introRef.current = null;
      } else {
        const travelDamping = 1 - Math.exp(-Math.min(delta, 0.05) * 3);
        current.radius += (target.radius - current.radius) * travelDamping;
        current.look.lerp(target.look, travelDamping);
        current.polarTilt += (target.polarTilt - current.polarTilt) * travelDamping;
        current.lift += (target.lift - current.lift) * travelDamping;
      }
    }

    // Device tilt adds a small look-around on top of the orbit. Hold it still while a toy is
    // held, so the thing under your finger doesn't slide away. The close-up and the hand-off
    // intro take priority: tilt eases back to zero while they're on screen.
    if (!isToyDragActive()) {
      const tiltAllowed = mode !== 'closeup' && introRef.current === null;
      const tilt = tiltAllowed ? getTiltTarget() : { azimuth: 0, polar: 0 };
      const tiltDamping = 1 - Math.exp(-Math.min(delta, 0.05) * 8);
      orbit.tiltAzimuth += (tilt.azimuth - orbit.tiltAzimuth) * tiltDamping;
      orbit.tiltPolar += (tilt.polar - orbit.tiltPolar) * tiltDamping;
    }
    const azimuth = orbit.currentAzimuth + orbit.tiltAzimuth;
    const orbitPolar = Math.max(DEFAULT_ORBIT.minPolar, Math.min(DEFAULT_ORBIT.maxPolar, orbit.currentPolar + orbit.tiltPolar));

    const lookTarget = current.look;
    const radius = current.radius * orbit.currentZoom;
    const polar = Math.max(0.3, orbitPolar - current.polarTilt);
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

    // Lift the subject above a bottom card by sliding the view window down the image.
    const perspective = camera as THREE.PerspectiveCamera;
    if (current.lift > 0.001) {
      perspective.setViewOffset(size.width, size.height, 0, current.lift * size.height, size.width, size.height);
    } else if (perspective.view?.enabled) {
      perspective.clearViewOffset();
    }
  });

  return null;
}
