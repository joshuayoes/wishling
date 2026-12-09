import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { type MutableRefObject, useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';


import { type PipLook } from '@/domain/traits';

import { createFacetedGeometry } from '../n64Utils';
import { BlobShadowMaterial } from '../environment/SoftShadows';
import { attachPipRim, createPipRimUniforms, PIP_RIM_STRENGTH, type PipRimUniforms } from './pipRim';
import { HEALTHY_CONDITION, type PipCondition, SICK_TINT, WHITE } from '../pipCondition';
import { paletteForLook, parseHex, SPOT_DIRECTIONS } from './pipLookPalette';
import {
  capturePointer,
  isPrimaryPress,
  projectRayToPlane,
  releasePointer,
} from '../pointerUtils';
import { footfallCue, happinessCue } from '@/audio/yardSoundCues';

import { canInteract, canPlayHard, yardHaptic, yardPlay } from '../yardBridge';
import { MUTED_PLAY_SADNESS, type YardInteractionState } from '../yardInteractionState';

import {
  type BeachBallState,
  createInitialPipState,
  type PipActivity,
  stepPipAndBall,
  triggerPipCheer,
} from './pipAI';

export interface PipHudSnapshot {
  activity: PipActivity;
  happiness: number;
  statusLabel: string;
}

interface PipEntityProps {
  ballStateRef: MutableRefObject<BeachBallState>;
  isSproutWateredRef: MutableRefObject<boolean>;
  yardStateRef: MutableRefObject<YardInteractionState>;
  onHudUpdate?: (snapshot: PipHudSnapshot) => void;
  /** Health from the domain layer. Omitted = always healthy (Carter's original behaviour). */
  conditionRef?: MutableRefObject<PipCondition>;
  /** Written every frame with Pip's world position so the camera can follow. */
  focusRef?: MutableRefObject<THREE.Vector3>;
  /** Per-wish look. Omitted = Pip's original colours, size and posture. */
  look?: PipLook;
  /**
   * Hatch pop-in: a size multiplier written by the scene's hatch director (0 = not out yet,
   * 1 = full size). While it's below 1 Pip stays put in the nest. Omitted = always full size.
   */
  arrivalRef?: MutableRefObject<number>;
}

/** Lying on its side: roll (radians) and the lift that keeps the rolled body on the grass. */
const DEAD_ROLL = 1.45;
const DEAD_LIFT = 0.4;
const FALL_SECONDS = 0.9;
/** Share of the fall spent toppling; the rest is a small settle after it hits the ground. */
const FALL_IMPACT_SHARE = 0.7;
const FALL_SETTLE_AMOUNT = 0.05;

/**
 * 0 → 1 over the fall: toppling speeds up like it's tipping under its own weight, then one
 * tiny settle back and down. Clamped to 1 afterwards (and for a pet that was already dead).
 */
function fallProgress(secondsSinceDeath: number): number {
  const progress = secondsSinceDeath / FALL_SECONDS;
  if (progress >= 1) return 1;
  if (progress <= 0) return 0;
  if (progress < FALL_IMPACT_SHARE) {
    const topple = progress / FALL_IMPACT_SHARE;
    return topple * topple;
  }
  const settle = (progress - FALL_IMPACT_SHARE) / (1 - FALL_IMPACT_SHARE);
  return 1 - Math.sin(settle * Math.PI) * FALL_SETTLE_AMOUNT;
}

function describeCondition(sadness: number, isDead: boolean, fallback: string): string {
  if (isDead) return 'Resting forever';
  if (sadness >= 0.85) return 'Fading…';
  if (sadness >= 0.6) return 'Too hungry to play';
  if (sadness >= 0.3) return 'Getting hungry';
  return fallback;
}

const FORWARD = new THREE.Vector3(0, 0, 1);
/** Leaf-ear spring: stiffness (pull back to rest), damping (how fast it settles), kick (from bounce speed). */
const LEAF_SPRING_STIFFNESS = 110;
const LEAF_SPRING_DAMPING = 9;
const LEAF_SPRING_KICK = 0.9;

/** Small faceted N64 heart (flat extruded classic heart silhouette). */
function createHeartGeometry(): THREE.ExtrudeGeometry {
  const s = 0.16;
  const shape = new THREE.Shape();
  shape.moveTo(0.25 * s, 0.25 * s);
  shape.bezierCurveTo(0.25 * s, 0.25 * s, 0.2 * s, 0, 0, 0);
  shape.bezierCurveTo(-0.3 * s, 0, -0.3 * s, 0.35 * s, -0.3 * s, 0.35 * s);
  shape.bezierCurveTo(-0.3 * s, 0.55 * s, -0.1 * s, 0.77 * s, 0.25 * s, 0.95 * s);
  shape.bezierCurveTo(0.6 * s, 0.77 * s, 0.8 * s, 0.55 * s, 0.8 * s, 0.35 * s);
  shape.bezierCurveTo(0.8 * s, 0.35 * s, 0.8 * s, 0, 0.5 * s, 0);
  shape.bezierCurveTo(0.35 * s, 0, 0.25 * s, 0.25 * s, 0.25 * s, 0.25 * s);
  const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
  geom.rotateZ(Math.PI);
  geom.center();
  return geom;
}

/**
 * Standalone animated 3D N64 entity for Pip!
 * Encapsulates Pip's faceted peach body, springy green leaf ears, expressive face,
 * waddling feet, pop-out purple watering can with falling droplets, comic excitement lines,
 * autonomous obstacle-aware wandering AI, tap-to-cheer, press-and-drag petting with
 * floating hearts, apple munching, and tire swing riding.
 */
export function PipEntity({
  ballStateRef,
  isSproutWateredRef,
  yardStateRef,
  onHudUpdate,
  conditionRef,
  focusRef,
  look,
  arrivalRef,
}: PipEntityProps) {
  const mouthRef = useRef<THREE.Mesh>(null);
  const cheeksRef = useRef<THREE.Group>(null);
  const deadEyesRef = useRef<THREE.Group>(null);
  const tintMaterialsRef = useRef<Array<THREE.MeshLambertMaterial> | null>(null);
  const rootRef = useRef<THREE.Group>(null);
  const bodyBounceRef = useRef<THREE.Group>(null);
  const leftEarRef = useRef<THREE.Mesh>(null);
  const rightEarRef = useRef<THREE.Mesh>(null);
  const leftFootRef = useRef<THREE.Mesh>(null);
  const rightFootRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const wateringCanRef = useRef<THREE.Group>(null);
  const dropletsRef = useRef<THREE.Group>(null);
  const exciteLinesRef = useRef<THREE.Group>(null);
  const happyEyesRef = useRef<THREE.Group>(null);
  const openEyesRef = useRef<THREE.Group>(null);
  const heartsRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const sparklesRef = useRef<THREE.Group>(null);
  // Leaf-ear spring: lags behind the body's bounce, overshoots, settles (secondary motion).
  const leafSpringRef = useRef({ angle: 0, velocity: 0, previousY: null as number | null });
  const rimUniformsRef = useRef<PipRimUniforms | null>(null);
  const bodyMaterialRef = useCallback((material: THREE.MeshLambertMaterial | null) => {
    if (!material) return;
    rimUniformsRef.current ??= createPipRimUniforms();
    attachPipRim(material, rimUniformsRef.current);
  }, []);

  const aiRef = useRef(createInitialPipState());
  // Mood sound: the happiness last cued, and when (scene seconds).
  const moodCueValueRef = useRef<number | null>(null);
  const moodCueAtRef = useRef(-Infinity);
  /**
   * Clock time Pip died on screen (drives the fall), or -Infinity when it was already dead on
   * mount (lie still, no replayed fall). null while alive.
   */
  const deathStartedAtRef = useRef<number | null>(null);
  const seenAliveRef = useRef(false);
  const hudSyncTimerRef = useRef(0);
  const pointerStrokeRef = useRef<{ lastX: number; lastZ: number; moved: number } | null>(
    null
  );

  // Look → colours. Primitive deps so a fresh-but-equal look object doesn't rebuild geometry.
  const bodyHue = look?.bodyHue;
  const leafColor = look?.leafColor;
  const spotColor = look?.spotColor;
  const spotCount = look?.spotCount ?? 0;
  const sizeScale = look?.sizeScale ?? 1;
  const tiltRadians = ((look?.tilt ?? 0) * Math.PI) / 180;

  const geoms = useMemo(() => {
    const palette = paletteForLook({ bodyHue, leafColor });
    const body = createFacetedGeometry(new THREE.IcosahedronGeometry(0.47, 1), palette.body, {
      variance: 0.06,
      seed: 901,
      topTintHex: palette.bodyTop,
      bottomTintHex: palette.bodyBottom,
    });
    const ear = createFacetedGeometry(new THREE.OctahedronGeometry(0.24, 0), palette.leaf, {
      variance: 0.07,
      seed: 902,
      topTintHex: palette.leafTop,
      bottomTintHex: palette.leafBottom,
    });
    const foot = createFacetedGeometry(new THREE.DodecahedronGeometry(0.14, 0), palette.foot, {
      variance: 0.05,
      seed: 903,
    });
    const arm = createFacetedGeometry(new THREE.DodecahedronGeometry(0.11, 0), palette.arm, {
      variance: 0.05,
      seed: 904,
    });
    // Freckles are vertex-coloured too, so the decay grey-out reaches them
    const spot = createFacetedGeometry(
      new THREE.IcosahedronGeometry(0.075, 0),
      spotColor ? parseHex(spotColor) : palette.bodyBottom,
      { variance: 0.04, seed: 905 }
    );
    const heart = createHeartGeometry();
    return { body, ear, foot, arm, spot, heart };
  }, [bodyHue, leafColor, spotColor]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  // Spot meshes come and go with the look: re-collect the grey-out materials next frame
  useEffect(() => {
    tintMaterialsRef.current = null;
  }, [geoms, spotCount]);

  // Press begins a potential petting stroke (a quick release without movement = cheerful tap)
  const handlePipPointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (!isPrimaryPress(event) || !canInteract()) return;
    event.stopPropagation();
    capturePointer(event);
    const yard = yardStateRef.current;
    yard.activeDrag = { kind: 'pip' };
    const point = projectRayToPlane(event.ray, 0.55);
    pointerStrokeRef.current = {
      lastX: point ? point[0] : aiRef.current.x,
      lastZ: point ? point[1] : aiRef.current.z,
      moved: 0,
    };
  };

  // Stroking back & forth across Pip (even slightly past his body) pets him
  const handlePipPointerMove = (event: ThreeEvent<PointerEvent>) => {
    const yard = yardStateRef.current;
    const stroke = pointerStrokeRef.current;
    if (!stroke || yard.activeDrag.kind !== 'pip') return;
    const point = projectRayToPlane(event.ray, 0.55);
    if (!point) return;

    stroke.moved += Math.hypot(point[0] - stroke.lastX, point[1] - stroke.lastZ);
    stroke.lastX = point[0];
    stroke.lastZ = point[1];

    const pip = aiRef.current;
    const distToPip = Math.hypot(point[0] - pip.x, point[1] - pip.z);
    if (stroke.moved > 0.08 && distToPip < 1.2) {
      yard.petting.isPetting = true;
      yard.petting.strokeEnergy = Math.min(1, yard.petting.strokeEnergy + 0.3);
      // A proper stroke (not a brush) counts as play.
      if (yard.petting.strokeEnergy >= 0.9) yardPlay('pet');
      const now = Date.now();
      if (now - yard.petting.lastHapticTime > 220) {
        yard.petting.lastHapticTime = now;
        yardHaptic('petTick');
      }
    }
  };

  // Quick tap cheers; releasing after a stroke simply ends the cuddle session
  const handlePipPointerUp = (event: ThreeEvent<PointerEvent>) => {
    const yard = yardStateRef.current;
    if (yard.activeDrag.kind !== 'pip') return;
    pointerStrokeRef.current = null;
    releasePointer(event);
    if (yard.petting.isPetting) {
      yard.petting.isPetting = false;
    } else if (canPlayHard()) {
      yardHaptic('tap');
      triggerPipCheer(aiRef.current);
      onHudUpdate?.({
        activity: aiRef.current.activity,
        happiness: aiRef.current.happiness,
        statusLabel: aiRef.current.statusLabel,
      });
    }
    yard.activeDrag = { kind: 'none' };
  };

  const handlePipPointerCancel = (event: ThreeEvent<PointerEvent>) => {
    const yard = yardStateRef.current;
    if (yard.activeDrag.kind !== 'pip') return;
    pointerStrokeRef.current = null;
    releasePointer(event);
    yard.petting.isPetting = false;
    yard.activeDrag = { kind: 'none' };
  };

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const pip = aiRef.current;
    const condition = conditionRef?.current ?? HEALTHY_CONDITION;
    const isDead = condition.isDead;
    if (!isDead) {
      seenAliveRef.current = true;
      deathStartedAtRef.current = null;
    } else if (deathStartedAtRef.current === null) {
      deathStartedAtRef.current = seenAliveRef.current ? t : -Infinity;
    }
    const fall = isDead ? fallProgress(t - (deathStartedAtRef.current ?? -Infinity)) : 0;
    const sadness = isDead ? 1 : THREE.MathUtils.clamp(condition.hunger, 0, 1);
    // Past this point Pip is too weak to wander or play: it just sits (petting only gets a wiggle).
    const isTooWeak = isDead || sadness > MUTED_PLAY_SADNESS;
    const yard = yardStateRef.current;
    // Still popping out of the egg: stay in the nest, just standing.
    const arrival = arrivalRef?.current ?? 1;
    const isArriving = arrival < 1;

    // Step autonomous AI (petting, apples, tire swing, wandering) + beach ball physics,
    // slower as hunger rises. A too-weak Pip doesn't step at all.
    if (!isTooWeak && !isArriving) {
      const { walkPhase, x, z } = pip;
      moodCueValueRef.current ??= pip.happiness;
      stepPipAndBall(pip, ballStateRef.current, delta * (1 - sadness * 0.8), yard);
      // Sounds (native plays them; the bridge rate-limits footsteps).
      const footfall = footfallCue(walkPhase, pip.walkPhase, pip.x !== x || pip.z !== z);
      if (footfall) yardHaptic(footfall === 'pad-left' ? 'footstepLeft' : 'footstepRight');
      const mood = happinessCue(moodCueValueRef.current, pip.happiness, t - moodCueAtRef.current);
      if (mood) {
        moodCueValueRef.current = pip.happiness;
        moodCueAtRef.current = t;
        yardHaptic(mood === 'health-up' ? 'moodUp' : 'moodDown');
      }
    }
    const activity = isTooWeak || isArriving ? 'idle' : pip.activity;

    // Inform YardProps when Pip is actively watering the sprout
    isSproutWateredRef.current = activity === 'watering' && pip.activePoiId === 'sprout';
    focusRef?.current.set(pip.x, 0.55, pip.z);

    // Throttle HUD state updates to ~4Hz so React never re-renders at 60/120fps
    hudSyncTimerRef.current += delta;
    if (hudSyncTimerRef.current >= 0.25) {
      hudSyncTimerRef.current = 0;
      onHudUpdate?.({
        activity,
        happiness: conditionRef ? 1 - sadness : pip.happiness,
        statusLabel: describeCondition(sadness, isDead, pip.statusLabel),
      });
    }

    if (!rootRef.current || !bodyBounceRef.current) return;
    if (arrivalRef) {
      rootRef.current.visible = arrival > 0.01;
      rootRef.current.scale.setScalar(sizeScale * Math.max(arrival, 0.001));
    }

    const isWalking =
      activity === 'wandering' || activity === 'goingToApple' || activity === 'goingToSwing';
    const isWatering = activity === 'watering';
    const isHopping = activity === 'happyHop';
    // A weak Pip still notices a stroke, but only with a feeble wiggle (see the ear bob).
    const isBeingPetted = activity === 'petting' || (isTooWeak && !isDead && yard.petting.isPetting);
    const isEating = activity === 'eatingApple';
    const isSwinging = activity === 'swinging';

    // Position & heading in world space (riding the tire seat while swinging; a dead Pip lies on its side)
    if (isSwinging) {
      rootRef.current.position.set(
        yard.tireSwing.seatWorldX,
        yard.tireSwing.seatWorldY - 0.18,
        yard.tireSwing.seatWorldZ
      );
      rootRef.current.rotation.set(yard.tireSwing.angleX * 0.85, 0.25, yard.tireSwing.angleZ * 0.85);
    } else {
      rootRef.current.position.set(pip.x, DEAD_LIFT * fall, pip.z);
      rootRef.current.rotation.set(0, pip.facing, DEAD_ROLL * fall);
    }

    // Grey-out: multiply every vertex-coloured Pip material toward a sick tint
    if (!tintMaterialsRef.current) {
      const found: Array<THREE.MeshLambertMaterial> = [];
      rootRef.current.traverse((node) => {
        const material = (node as THREE.Mesh).material;
        if (material instanceof THREE.MeshLambertMaterial && material.vertexColors) found.push(material);
      });
      tintMaterialsRef.current = found;
    }
    for (const material of tintMaterialsRef.current) material.color.lerpColors(WHITE, SICK_TINT, sadness);

    // Bouncy N64 locomotion & idle breathing
    let bounceY = 0;
    let waddleZ = 0;
    let pitchX = 0;
    let squashY = 1;
    let squashXZ = 1;

    if (isBeingPetted) {
      // Cozy squished purr / wiggle
      const purr = Math.sin(t * 14);
      bounceY = 0.01 + Math.abs(purr) * 0.02;
      squashY = 0.86 + purr * 0.05;
      squashXZ = 1.12 - purr * 0.04;
      waddleZ = Math.sin(t * 7) * 0.09;
      pitchX = 0.05;
    } else if (isEating) {
      // Enthusiastic rapid munching head-nod with chew pulse
      const munch = Math.abs(Math.sin(t * 16));
      pitchX = 0.22 + munch * 0.16;
      squashY = 0.93 + munch * 0.07;
      squashXZ = 1.05 - munch * 0.04;
      bounceY = munch * 0.02;
    } else if (isSwinging) {
      const joy = Math.sin(t * 6);
      bounceY = 0.05 + Math.abs(joy) * 0.03;
      squashY = 0.97 + Math.sin(t * 8) * 0.03;
      squashXZ = 1.02;
      waddleZ = Math.sin(t * 5) * 0.05;
    } else if (isHopping) {
      const hopWave = Math.abs(Math.sin(t * 11));
      bounceY = hopWave * 0.44;
      squashY = 0.92 + hopWave * 0.18;
      squashXZ = 1.06 - hopWave * 0.1;
      waddleZ = Math.sin(t * 14) * 0.12;
    } else if (isWalking) {
      const stride = Math.sin(pip.walkPhase);
      bounceY = Math.abs(stride) * 0.14;
      waddleZ = stride * 0.11;
      pitchX = 0.08;
      squashY = 0.95 + Math.abs(stride) * 0.08;
      squashXZ = 1.03 - Math.abs(stride) * 0.05;
    } else if (isWatering) {
      bounceY = Math.sin(t * 5.2) * 0.025;
      pitchX = 0.14 + Math.sin(t * 4.5) * 0.03;
      waddleZ = Math.sin(t * 3.8) * 0.04;
      squashY = 0.98 + Math.sin(t * 5.2) * 0.025;
      squashXZ = 1.01;
    } else {
      // Idle gentle breathing & curious look
      const breath = Math.sin(t * 2.6);
      bounceY = breath * 0.015;
      squashY = 1 + breath * 0.025;
      squashXZ = 1 - breath * 0.015;
      waddleZ = Math.sin(t * 1.3) * 0.04;
    }

    // Hunger slumps the body: lower, squatter, head hanging forward; breathing slows to a stop at death
    if (isDead) {
      bounceY = 0;
      waddleZ = 0;
    }
    bodyBounceRef.current.position.y = 0.48 + bounceY - sadness * 0.1;
    bodyBounceRef.current.rotation.set(pitchX + sadness * 0.3, 0, waddleZ * (1 - sadness));
    bodyBounceRef.current.scale.set(
      squashXZ * (1 + sadness * 0.08),
      squashY * (1 - sadness * 0.15),
      squashXZ * (1 + sadness * 0.08)
    );

    // The rim glow fades with Pip's health.
    if (rimUniformsRef.current) rimUniformsRef.current.uRimStrength.value = PIP_RIM_STRENGTH * (1 - sadness);

    // Leaf spring: the body's vertical speed kicks the ears, which wobble and settle.
    const spring = leafSpringRef.current;
    const dt = Math.min(Math.max(delta, 1e-3), 0.05);
    const bodyY = bounceY;
    const verticalSpeed = spring.previousY === null ? 0 : (bodyY - spring.previousY) / dt;
    spring.previousY = bodyY;
    const springAcceleration = -LEAF_SPRING_STIFFNESS * spring.angle - LEAF_SPRING_DAMPING * spring.velocity - verticalSpeed * LEAF_SPRING_KICK;
    spring.velocity += springAcceleration * dt;
    spring.angle = THREE.MathUtils.clamp(spring.angle + spring.velocity * dt, -0.4, 0.4);
    const leafJiggle = isDead ? 0 : spring.angle * (1 - sadness * 0.6);

    // Open-eye sparkles glint now and then.
    if (sparklesRef.current) {
      const glint = Math.pow(Math.max(0, Math.sin(t * 1.7)), 12);
      sparklesRef.current.scale.setScalar(1 + glint * 0.6);
    }

    // Secondary springy motion on Pip's iconic twin green leaf ears; hunger makes them flop down
    if (leftEarRef.current && rightEarRef.current) {
      const earBob = isSwinging
        ? Math.sin(t * 9) * 0.22
        : isBeingPetted
          ? Math.sin(t * 10) * (isTooWeak ? 0.05 : 0.14)
          : isWalking
            ? Math.sin(pip.walkPhase - 0.8) * 0.18
            : isHopping
              ? Math.sin(t * 15) * 0.24
              : Math.sin(t * 3.2) * 0.06;
      const droop = sadness * 1.3;
      leftEarRef.current.rotation.z = 0.56 + earBob * (1 - sadness * 0.7) + droop + leafJiggle;
      rightEarRef.current.rotation.z = -0.56 - earBob * (1 - sadness * 0.7) - droop - leafJiggle;
    }

    // Mouth flattens, cheeks fade
    if (mouthRef.current) mouthRef.current.scale.set(1.15 * (1 - sadness * 0.2), 0.85 * (1 - sadness * 0.7), 0.6);
    if (cheeksRef.current) cheeksRef.current.visible = sadness < 0.5;

    // Alternating stubby feet stride (joyful kicking while swinging)
    if (leftFootRef.current && rightFootRef.current) {
      if (isSwinging) {
        const kick = Math.sin(t * 12) * 0.22;
        leftFootRef.current.position.set(-0.18, 0.12 + Math.max(0, kick) * 0.5, 0.1 + kick);
        rightFootRef.current.position.set(
          0.18,
          0.12 + Math.max(0, -kick) * 0.5,
          0.1 - kick
        );
      } else {
        const swing = isWalking ? Math.sin(pip.walkPhase) * 0.15 : 0;
        leftFootRef.current.position.set(-0.18, 0.12 + Math.max(0, swing * 0.6), 0.02 + swing);
        rightFootRef.current.position.set(
          0.18,
          0.12 + Math.max(0, -swing * 0.6),
          0.02 - swing
        );
      }
    }

    // Arms swing while walking, or hold the purple watering can while watering
    if (leftArmRef.current && rightArmRef.current) {
      if (isWatering) {
        leftArmRef.current.position.set(-0.24, -0.02, 0.42);
        rightArmRef.current.position.set(0.24, -0.02, 0.42);
      } else {
        const armSwing = isWalking ? Math.sin(pip.walkPhase) * 0.12 : Math.sin(t * 2.5) * 0.02;
        leftArmRef.current.position.set(-0.42, -0.02, 0.12 - armSwing);
        rightArmRef.current.position.set(0.42, -0.02, 0.12 + armSwing);
      }
    }

    // Toggle happy ^ ^ eyes vs blinking dark eyes
    const showHappyEyes =
      (isWatering || isHopping || isEating || isSwinging || (isBeingPetted && !isTooWeak)) && sadness < 0.3;
    if (happyEyesRef.current && openEyesRef.current && deadEyesRef.current) {
      deadEyesRef.current.visible = isDead;
      happyEyesRef.current.visible = !isDead && showHappyEyes;
      openEyesRef.current.visible = !isDead && !showHappyEyes;
      if (!showHappyEyes) {
        const blinkCycle = t % 3.6;
        const isBlinking = blinkCycle > 3.45;
        // Hungry eyes go heavy-lidded
        openEyesRef.current.scale.y = (isBlinking ? 0.15 : 1) * (1 - sadness * 0.6);
      }
    }

    // Show purple watering can & animated falling water droplets during watering state
    if (wateringCanRef.current) {
      wateringCanRef.current.visible = isWatering;
      if (isWatering) {
        wateringCanRef.current.rotation.x = 0.25 + Math.sin(t * 5.2) * 0.08;
      }
    }

    if (dropletsRef.current) {
      dropletsRef.current.visible = isWatering;
      if (isWatering) {
        dropletsRef.current.children.forEach((drop, idx) => {
          const p = (t * 2.6 + idx * 0.33) % 1;
          drop.position.set((idx - 1) * 0.055 * p, -p * 0.38, p * 0.22);
          const s = Math.sin(p * Math.PI);
          drop.scale.setScalar(Math.max(0.01, s));
        });
      }
    }

    // White comic excitement lines during watering / cheer / munching / swinging
    if (exciteLinesRef.current) {
      const showLines = isWatering || isHopping || isEating || isSwinging;
      exciteLinesRef.current.visible = showLines;
      if (showLines) {
        const pulse = 0.92 + Math.sin(t * 10) * 0.12;
        exciteLinesRef.current.scale.setScalar(pulse);
      }
    }

    // Floating pink hearts rising & pulsing above Pip's head while being petted
    if (heartsRef.current) {
      // A too-hungry Pip only wiggles; no hearts until it's fed.
      heartsRef.current.visible = isBeingPetted && !isTooWeak;
      if (isBeingPetted) {
        heartsRef.current.children.forEach((heart, idx) => {
          const p = (t * 0.85 + idx * 0.33) % 1;
          heart.position.set(
            (idx - 1) * 0.16 + Math.sin(t * 2 + idx * 1.7) * 0.03,
            p * 0.5,
            (idx - 1) * 0.04
          );
          const s = Math.max(0.01, Math.sin(p * Math.PI));
          heart.scale.setScalar(s);
          heart.rotation.y = t * 2.5 + idx;
        });
      }
    }

    // Soft N64 ground blob shadow (hidden while Pip rides the tire swing)
    if (shadowRef.current) {
      shadowRef.current.visible = !isSwinging;
      const shadowScale = Math.max(0.58, 1 - bounceY * 0.55);
      shadowRef.current.scale.set(shadowScale * (1 + fall * 0.5), shadowScale, 1);
    }
  });

  return (
    <group
      ref={rootRef}
      position={[-0.14, 0, 2.18]}
      scale={sizeScale}
      onPointerDown={handlePipPointerDown}
      onPointerMove={handlePipPointerMove}
      onPointerUp={handlePipPointerUp}
      onPointerCancel={handlePipPointerCancel}>
      {/* Ground contact shadow */}
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} renderOrder={1}>
        {/* Soft contact shadow: a feathered blob instead of a hard disc */}
        <planeGeometry args={[1.05, 1.05]} />
        <BlobShadowMaterial opacity={0.5} />
      </mesh>

      {/* Stubby waddling feet */}
      <mesh ref={leftFootRef} geometry={geoms.foot} position={[-0.18, 0.12, 0.02]} scale={[0.95, 0.72, 1.15]} castShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
      <mesh ref={rightFootRef} geometry={geoms.foot} position={[0.18, 0.12, 0.02]} scale={[0.95, 0.72, 1.15]} castShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>

      {/* Floating pink petting hearts above Pip's head */}
      <group ref={heartsRef} position={[0, 1.15, 0]} visible={false}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} geometry={geoms.heart}>
            <meshBasicMaterial color={i === 1 ? '#ff9dbd' : '#ff7fa8'} />
          </mesh>
        ))}
      </group>

      {/* Per-wish tilt: a fixed lean around Pip's feet, under all the animated motion */}
      <group rotation={[0, 0, tiltRadians]}>
      {/* Main bouncy body group */}
      <group ref={bodyBounceRef} position={[0, 0.48, 0]}>
        {/* Chunky faceted peach body */}
        <mesh geometry={geoms.body} scale={[1.05, 0.96, 0.98]} castShadow receiveShadow>
          <meshLambertMaterial ref={bodyMaterialRef} vertexColors flatShading />
          {/* Per-wish freckles, sitting just proud of the body surface, kept off the face */}
          {SPOT_DIRECTIONS.slice(0, spotCount).map(([x, y, z]) => {
            const direction = new THREE.Vector3(x, y, z).normalize();
            return (
              <mesh
                key={`${x}:${y}:${z}`}
                geometry={geoms.spot}
                position={direction.clone().multiplyScalar(0.455)}
                quaternion={new THREE.Quaternion().setFromUnitVectors(FORWARD, direction)}
                scale={[1, 1, 0.45]}>
                <meshLambertMaterial vertexColors flatShading />
              </mesh>
            );
          })}
        </mesh>

        {/* Signature twin faceted green leaf ears */}
        <mesh
          ref={leftEarRef}
          geometry={geoms.ear}
          position={[-0.25, 0.49, -0.02]}
          rotation={[0.08, 0.2, 0.56]}
          scale={[0.82, 1.48, 0.56]}
          castShadow>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>
        <mesh
          ref={rightEarRef}
          geometry={geoms.ear}
          position={[0.25, 0.49, -0.02]}
          rotation={[0.08, -0.2, -0.56]}
          scale={[0.82, 1.48, 0.56]}
          castShadow>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>

        {/* Cute nubby arms */}
        <mesh ref={leftArmRef} geometry={geoms.arm} position={[-0.42, -0.02, 0.12]} scale={[1, 0.85, 1.1]} castShadow>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>
        <mesh ref={rightArmRef} geometry={geoms.arm} position={[0.42, -0.02, 0.12]} scale={[1, 0.85, 1.1]} castShadow>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>

        {/* ================= EXPRESSIVE FACE (FRONT +Z) ================= */}
        {/* Happy curved ^ ^ eyes (visible during watering / cheer / petting / munching / swinging) */}
        <group ref={happyEyesRef} position={[0, 0.08, 0.455]}>
          {/* Left ^ eye */}
          <mesh position={[-0.18, 0.02, 0]} rotation={[0, 0, 0.56]}>
            <boxGeometry args={[0.105, 0.044, 0.045]} />
            <meshBasicMaterial color="#362016" />
          </mesh>
          <mesh position={[-0.115, 0.02, 0]} rotation={[0, 0, -0.56]}>
            <boxGeometry args={[0.105, 0.044, 0.045]} />
            <meshBasicMaterial color="#362016" />
          </mesh>
          {/* Right ^ eye */}
          <mesh position={[0.115, 0.02, 0]} rotation={[0, 0, 0.56]}>
            <boxGeometry args={[0.105, 0.044, 0.045]} />
            <meshBasicMaterial color="#362016" />
          </mesh>
          <mesh position={[0.18, 0.02, 0]} rotation={[0, 0, -0.56]}>
            <boxGeometry args={[0.105, 0.044, 0.045]} />
            <meshBasicMaterial color="#362016" />
          </mesh>
        </group>

        {/* Open blinking oval eyes (visible while wandering / idle) */}
        <group ref={openEyesRef} position={[0, 0.08, 0.44]} visible={false}>
          <mesh position={[-0.15, 0.01, 0]} scale={[0.9, 1.2, 0.6]}>
            <dodecahedronGeometry args={[0.052, 0]} />
            <meshBasicMaterial color="#352017" />
          </mesh>
          <mesh position={[0.15, 0.01, 0]} scale={[0.9, 1.2, 0.6]}>
            <dodecahedronGeometry args={[0.052, 0]} />
            <meshBasicMaterial color="#352017" />
          </mesh>
          {/* Eye sparkles: a round catchlight up-right and a tiny one low-left, glinting now and then */}
          <group ref={sparklesRef}>
            {[-0.15, 0.15].map((eyeX) => (
              <group key={eyeX}>
                <mesh position={[eyeX + 0.016, 0.026, 0.03]}>
                  <icosahedronGeometry args={[0.017, 0]} />
                  <meshBasicMaterial color="#ffffff" toneMapped={false} />
                </mesh>
                <mesh position={[eyeX - 0.014, -0.016, 0.03]}>
                  <icosahedronGeometry args={[0.008, 0]} />
                  <meshBasicMaterial color="#ffffff" toneMapped={false} />
                </mesh>
              </group>
            ))}
          </group>
        </group>

        {/* ✕ ✕ eyes (dead) */}
        <group ref={deadEyesRef} position={[0, 0.08, 0.45]} visible={false}>
          {[-0.15, 0.15].map((eyeX) =>
            [0.78, -0.78].map((angle) => (
              <mesh key={`${eyeX}:${angle}`} position={[eyeX, 0.01, 0]} rotation={[0, 0, angle]}>
                <boxGeometry args={[0.13, 0.036, 0.045]} />
                <meshBasicMaterial color="#362016" />
              </mesh>
            ))
          )}
        </group>

        {/* Cute open smile (flattens with hunger) */}
        <mesh ref={mouthRef} position={[0, -0.02, 0.44]} scale={[1.15, 0.85, 0.6]}>
          <dodecahedronGeometry args={[0.068, 0]} />
          <meshBasicMaterial color="#d45648" />
        </mesh>

        {/* Rosy cheek dots */}
        <group ref={cheeksRef}>
          <mesh position={[-0.25, -0.03, 0.39]} scale={[1.2, 0.75, 0.5]}>
            <dodecahedronGeometry args={[0.055, 0]} />
            <meshBasicMaterial color="#e07b6e" />
          </mesh>
          <mesh position={[0.25, -0.03, 0.39]} scale={[1.2, 0.75, 0.5]}>
            <dodecahedronGeometry args={[0.055, 0]} />
            <meshBasicMaterial color="#e07b6e" />
          </mesh>
        </group>

        {/* ================= POP-OUT PURPLE WATERING CAN ================= */}
        <group ref={wateringCanRef} position={[0.02, -0.08, 0.56]}>
          {/* Purple can body */}
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.13, 0.15, 0.24, 7]} />
            <meshLambertMaterial color="#9e74d9" flatShading />
          </mesh>
          {/* Spout pointing forward-down */}
          <mesh position={[0, -0.02, 0.2]} rotation={[1.28, 0, 0]} castShadow>
            <cylinderGeometry args={[0.026, 0.044, 0.26, 6]} />
            <meshLambertMaterial color="#b48ced" flatShading />
          </mesh>
          {/* Nozzle rose */}
          <mesh position={[0, -0.06, 0.32]} rotation={[1.28, 0, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.026, 0.05, 6]} />
            <meshLambertMaterial color="#c8a8fa" flatShading />
          </mesh>
          {/* Can handle */}
          <mesh position={[0, 0.08, -0.1]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.09, 0.022, 5, 7, Math.PI * 1.2]} />
            <meshLambertMaterial color="#855ec0" flatShading />
          </mesh>

          {/* Animated falling sky-blue water droplets */}
          <group ref={dropletsRef} position={[0, -0.08, 0.34]}>
            {[0, 1, 2].map((i) => (
              <mesh key={i}>
                <octahedronGeometry args={[0.045, 0]} />
                <meshBasicMaterial color="#7bd9ff" />
              </mesh>
            ))}
          </group>
        </group>

        {/* ================= COMIC EXCITEMENT LINES ABOVE HEAD ================= */}
        <group ref={exciteLinesRef} position={[0.42, 0.66, 0.05]}>
          <mesh position={[-0.06, 0.08, 0]} rotation={[0, 0, -0.35]}>
            <coneGeometry args={[0.045, 0.24, 3]} />
            <meshBasicMaterial color="#fffdf5" />
          </mesh>
          <mesh position={[0.12, -0.04, 0]} rotation={[0, 0, -0.95]}>
            <coneGeometry args={[0.04, 0.22, 3]} />
            <meshBasicMaterial color="#fffdf5" />
          </mesh>
        </group>
      </group>
      </group>
    </group>
  );
}
