import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import { type BeachBallState, SPROUT_POS } from '../entities/pipAI';
import {
  createBeachBallTexture,
  createFacetedGeometry,
  createGrassTexture,
  createSidewalkTexture,
  createWoodPlankTexture,
} from '../n64Utils';
import {
  capturePointer,
  isPrimaryPress,
  projectRayToPlane,
  releasePointer,
} from '../pointerUtils';
import { canInteract, canPlayHard, yardHaptic, yardPlay } from '../yardBridge';
import {
  APPLE_RADIUS,
  APPLE_TAPS_TO_DROP,
  INITIAL_APPLE_LOCAL_POSITIONS,
  TIRE_ROPE_LENGTH,
  TIRE_SWING_PIVOT,
  TREE_WORLD_POS,
  type YardInteractionState,
} from '../yardInteractionState';

interface YardPropsComponentProps {
  ballStateRef: MutableRefObject<BeachBallState>;
  isSproutWateredRef: MutableRefObject<boolean>;
  yardStateRef: MutableRefObject<YardInteractionState>;
}

const tempSeatVec = new THREE.Vector3();

const APPLE_LANDING_TARGETS: ReadonlyArray<readonly [number, number]> = [
  [-1.62, 2.32],
  [-1.18, 2.52],
  [-0.78, 2.24],
];

const APPLE_MIN_X = -2.2;
const APPLE_MAX_X = 1.45;
const APPLE_MIN_Z = 1.3;
const APPLE_MAX_Z = 2.95;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pushOutOfCircle(
  x: number,
  z: number,
  cx: number,
  cz: number,
  radius: number
): [number, number] {
  const dx = x - cx;
  const dz = z - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist < 0.0001) {
      return [cx + radius, cz];
    }
    const scale = radius / dist;
    return [cx + dx * scale, cz + dz * scale];
  }
  return [x, z];
}

/**
 * Low-poly daisy flower cluster (pink or white petals with golden center).
 */
function FlowerCluster({
  position,
  scale = 1,
  petalColor = '#f7d5de',
}: {
  position: [number, number, number];
  scale?: number;
  petalColor?: string;
}) {
  return (
    <group position={position} scale={scale}>
      {/* Leaf base */}
      <mesh position={[0, 0.04, 0]} rotation={[0, 0.3, 0]} castShadow>
        <coneGeometry args={[0.22, 0.12, 5]} />
        <meshLambertMaterial color="#558d37" flatShading />
      </mesh>
      {/* 5 blocky N64 petals */}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.11, 0.14, Math.sin(a) * 0.11]}
            rotation={[0.25, -a, 0]}
            castShadow>
            <dodecahedronGeometry args={[0.072, 0]} />
            <meshLambertMaterial color={petalColor} flatShading />
          </mesh>
        );
      })}
      {/* Yellow pollen center */}
      <mesh position={[0, 0.16, 0]}>
        <dodecahedronGeometry args={[0.055, 0]} />
        <meshLambertMaterial color="#f5cf4d" flatShading />
      </mesh>
    </group>
  );
}

/**
 * Small 3-blade low-poly grass tuft scattered on the sunny lawn.
 */
function GrassTuft({
  position,
  scale = 1,
  rotationY = 0,
}: {
  position: [number, number, number];
  scale?: number;
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh position={[-0.07, 0.11, 0]} rotation={[0.1, 0, 0.32]}>
        <coneGeometry args={[0.05, 0.24, 4]} />
        <meshLambertMaterial color="#5c9335" flatShading />
      </mesh>
      <mesh position={[0.01, 0.13, 0.04]} rotation={[-0.18, 0.4, -0.05]}>
        <coneGeometry args={[0.055, 0.28, 4]} />
        <meshLambertMaterial color="#6da63c" flatShading />
      </mesh>
      <mesh position={[0.08, 0.1, -0.03]} rotation={[0.05, -0.3, -0.34]}>
        <coneGeometry args={[0.048, 0.22, 4]} />
        <meshLambertMaterial color="#4f842e" flatShading />
      </mesh>
    </group>
  );
}

/**
 * Wooden picket fence segment along X axis (centered at origin).
 */
function PicketFenceRun({
  position,
  rotationY = 0,
  length,
  picketSpacing = 0.34,
  woodTex,
}: {
  position: [number, number, number];
  rotationY?: number;
  length: number;
  picketSpacing?: number;
  woodTex: THREE.DataTexture;
}) {
  const count = Math.max(2, Math.floor(length / picketSpacing));
  const picketPositions = useMemo(() => {
    const arr: Array<number> = [];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5;
      arr.push(t * (length - 0.2));
    }
    return arr;
  }, [count, length]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Horizontal rails */}
      <mesh position={[0, 0.32, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.11, 0.08]} />
        <meshLambertMaterial color="#b97d42" flatShading />
      </mesh>
      <mesh position={[0, 0.78, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.11, 0.08]} />
        <meshLambertMaterial color="#c4874a" flatShading />
      </mesh>

      {/* End posts */}
      <mesh position={[-length / 2, 0.56, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.18, 1.14, 0.18]} />
        <meshLambertMaterial color="#b5773c" flatShading />
      </mesh>
      <mesh position={[length / 2, 0.56, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.18, 1.14, 0.18]} />
        <meshLambertMaterial color="#b5773c" flatShading />
      </mesh>

      {/* Pointed pickets */}
      {picketPositions.map((px, i) => (
        <group key={i} position={[px, 0, 0.04]}>
          <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.22, 0.92, 0.08]} />
            <meshLambertMaterial map={woodTex} flatShading />
          </mesh>
          <mesh position={[0, 1.04, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.155, 0.22, 4]} />
            <meshLambertMaterial color="#d49958" flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Sage-green arched wooden garden gate on the front-right with hinged door & slide latch.
 */
function GardenGate({
  position,
  yardStateRef,
}: {
  position: [number, number, number];
  yardStateRef: MutableRefObject<YardInteractionState>;
}) {
  const gateDoorPivotRef = useRef<THREE.Group>(null);
  const latchRef = useRef<THREE.Mesh>(null);
  const slatHeights = [0.96, 1.1, 1.18, 1.2, 1.18, 1.1, 0.96];
  const slatWidth = 0.21;

  useFrame((_, delta) => {
    const safeDt = Math.min(delta, 0.05);
    const gate = yardStateRef.current.gate;
    const targetAngle = gate.isOpen ? -1.42 : 0;
    const targetLatch = gate.isOpen ? 1 : 0;

    gate.currentAngle = THREE.MathUtils.damp(gate.currentAngle, targetAngle, 6.5, safeDt);
    gate.latchOpen = THREE.MathUtils.damp(gate.latchOpen, targetLatch, 12, safeDt);

    if (gateDoorPivotRef.current) {
      gateDoorPivotRef.current.rotation.y = gate.currentAngle;
    }
    if (latchRef.current) {
      latchRef.current.position.x = -0.1 - gate.latchOpen * 0.12;
    }
  });

  const handleToggleGate = (event: ThreeEvent<PointerEvent>) => {
    if (!isPrimaryPress(event) || !canInteract()) return;
    event.stopPropagation();
    yardStateRef.current.gate.isOpen = !yardStateRef.current.gate.isOpen;
    yardHaptic('tap');
    yardHaptic(yardStateRef.current.gate.isOpen ? 'gateOpen' : 'gateClose');
  };

  return (
    <group position={position}>
      {/* Left and right heavy fence gate posts (fixed) */}
      <mesh position={[-0.86, 0.56, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.2, 1.16, 0.2]} />
        <meshLambertMaterial color="#b77b3f" flatShading />
      </mesh>
      <mesh position={[0.86, 0.56, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.2, 1.16, 0.2]} />
        <meshLambertMaterial color="#b77b3f" flatShading />
      </mesh>

      {/* Hinged gate door pivoting from the left hinge post */}
      <group ref={gateDoorPivotRef} position={[-0.76, 0, 0.02]} onPointerDown={handleToggleGate}>
        {/* Sage-green vertical slats forming an arched silhouette */}
        {slatHeights.map((h, i) => {
          const x = (i - 3) * 0.225;
          return (
            <mesh key={i} position={[x + 0.76, h / 2 + 0.04, 0]} castShadow receiveShadow>
              <boxGeometry args={[slatWidth, h, 0.09]} />
              <meshLambertMaterial color={i % 2 === 0 ? '#85a65d' : '#7c9d55'} flatShading />
            </mesh>
          );
        })}

        {/* Gate cross braces */}
        <mesh position={[0.76, 0.34, 0.05]} castShadow>
          <boxGeometry args={[1.56, 0.13, 0.06]} />
          <meshLambertMaterial color="#73944e" flatShading />
        </mesh>
        <mesh position={[0.76, 0.82, 0.05]} castShadow>
          <boxGeometry args={[1.56, 0.13, 0.06]} />
          <meshLambertMaterial color="#73944e" flatShading />
        </mesh>

        {/* Dark iron strap hinges (left side) */}
        <mesh position={[0.12, 0.82, 0.09]} castShadow>
          <boxGeometry args={[0.42, 0.12, 0.05]} />
          <meshLambertMaterial color="#4b4b53" flatShading />
        </mesh>
        <mesh position={[0.12, 0.34, 0.09]} castShadow>
          <boxGeometry args={[0.42, 0.12, 0.05]} />
          <meshLambertMaterial color="#4b4b53" flatShading />
        </mesh>

        {/* Dark iron slide latch (right side) */}
        <group position={[1.38, 0.62, 0.1]}>
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.12, 0.06]} />
            <meshLambertMaterial color="#4a4a52" flatShading />
          </mesh>
          <mesh ref={latchRef} position={[-0.1, 0.02, 0.05]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 0.08, 6]} />
            <meshLambertMaterial color="#37373e" flatShading />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * World-space interactive apples that shake on tap, drop onto the lawn, roll/drag, get eaten, and regrow.
 */
function InteractiveApples({
  yardStateRef,
}: {
  yardStateRef: MutableRefObject<YardInteractionState>;
}) {
  const appleGroupRefs = useRef<Array<THREE.Group | null>>([null, null, null]);
  const regrowScalesRef = useRef<Array<number>>([1, 1, 1]);

  const appleGeom = useMemo(() => {
    return createFacetedGeometry(new THREE.IcosahedronGeometry(APPLE_RADIUS, 1), 0xd93f32, {
      variance: 0.07,
      seed: 415,
      topTintHex: 0xf25c46,
      bottomTintHex: 0x9e251f,
    });
  }, []);

  useEffect(() => {
    return () => {
      appleGeom.dispose();
    };
  }, [appleGeom]);

  useFrame(({ clock }, delta) => {
    const safeDt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const apples = yardStateRef.current.apples;

    for (let i = 0; i < apples.length; i++) {
      const apple = apples[i];
      const group = appleGroupRefs.current[i];

      if (apple.status === 'hanging') {
        regrowScalesRef.current[i] = THREE.MathUtils.damp(regrowScalesRef.current[i], 1, 5.5, safeDt);
        const baseScale = regrowScalesRef.current[i];

        let rotX = 0;
        let rotZ = Math.sin(t * 1.8 + i * 1.3) * 0.04;
        let scaleX = baseScale;
        let scaleY = baseScale;
        let scaleZ = baseScale;

        if (apple.shakeTimer > 0) {
          apple.shakeTimer = Math.max(0, apple.shakeTimer - safeDt);
          const shakeAmp = (apple.shakeTimer / 0.45) * 0.4;
          rotZ = Math.sin(t * 42 + i * 2.1) * shakeAmp;
          rotX = Math.cos(t * 36 + i * 1.7) * shakeAmp * 0.65;
          const squash = 1 + Math.sin(t * 48) * shakeAmp * 0.2;
          scaleX = baseScale * squash;
          scaleY = baseScale / squash;
          scaleZ = baseScale * squash;
        }

        if (group) {
          group.visible = true;
          group.position.set(apple.x, apple.y, apple.z);
          group.rotation.set(rotX, 0, rotZ);
          group.scale.set(scaleX, scaleY, scaleZ);
        }
      } else if (apple.status === 'falling') {
        apple.vy -= 14 * safeDt;
        apple.x += apple.vx * safeDt;
        apple.y += apple.vy * safeDt;
        apple.z += apple.vz * safeDt;
        apple.rotZ -= apple.vx * safeDt * 3.2;
        apple.rotX += apple.vz * safeDt * 3.2;

        // Keep fallen apples clear of tree trunk & boulder and inside walkable lawn
        let [px, pz] = pushOutOfCircle(apple.x, apple.z, -2.55, 0.75, 1.05);
        [px, pz] = pushOutOfCircle(px, pz, -2.18, 1.38, 0.72);
        apple.x = clamp(px, APPLE_MIN_X, APPLE_MAX_X);
        apple.z = clamp(pz, APPLE_MIN_Z, APPLE_MAX_Z);

        if (apple.y <= APPLE_RADIUS) {
          apple.y = APPLE_RADIUS;
          if (Math.abs(apple.vy) > 1.2) {
            apple.vy = Math.abs(apple.vy) * 0.35;
            apple.vx *= 0.6;
            apple.vz *= 0.6;
          } else {
            apple.status = 'ground';
            apple.vx = 0;
            apple.vy = 0;
            apple.vz = 0;
          }
        }

        if (group) {
          group.visible = true;
          group.position.set(apple.x, apple.y, apple.z);
          group.rotation.set(apple.rotX, 0, apple.rotZ);
          group.scale.setScalar(1);
        }
      } else if (apple.status === 'ground') {
        if (!apple.isGrabbed) {
          apple.x += apple.vx * safeDt;
          apple.z += apple.vz * safeDt;

          const friction = Math.exp(-3.4 * safeDt);
          apple.vx *= friction;
          apple.vz *= friction;
          if (Math.hypot(apple.vx, apple.vz) < 0.02) {
            apple.vx = 0;
            apple.vz = 0;
          }

          if (apple.x < APPLE_MIN_X) {
            apple.x = APPLE_MIN_X;
            apple.vx = Math.abs(apple.vx) * 0.55;
          } else if (apple.x > APPLE_MAX_X) {
            apple.x = APPLE_MAX_X;
            apple.vx = -Math.abs(apple.vx) * 0.55;
          }
          if (apple.z < APPLE_MIN_Z) {
            apple.z = APPLE_MIN_Z;
            apple.vz = Math.abs(apple.vz) * 0.55;
          } else if (apple.z > APPLE_MAX_Z) {
            apple.z = APPLE_MAX_Z;
            apple.vz = -Math.abs(apple.vz) * 0.55;
          }

          let [px, pz] = pushOutOfCircle(apple.x, apple.z, -2.55, 0.75, 1.05);
          [px, pz] = pushOutOfCircle(px, pz, -2.18, 1.38, 0.72);
          apple.x = clamp(px, APPLE_MIN_X, APPLE_MAX_X);
          apple.z = clamp(pz, APPLE_MIN_Z, APPLE_MAX_Z);

          apple.rotZ -= (apple.vx * safeDt) / APPLE_RADIUS;
          apple.rotX += (apple.vz * safeDt) / APPLE_RADIUS;
          apple.y = APPLE_RADIUS;
        }

        if (group) {
          group.visible = true;
          group.position.set(apple.x, apple.y, apple.z);
          group.rotation.set(apple.rotX, 0, apple.rotZ);
          const targetScale = apple.isGrabbed ? 1.08 : 1.0;
          const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, 14, safeDt);
          group.scale.setScalar(nextScale);
        }
      } else if (apple.status === 'beingEaten') {
        const eatScale = Math.max(0.01, 1 - apple.eatProgress);
        const crunch = 1 + Math.sin(t * 28 + i) * 0.08;
        if (group) {
          group.visible = true;
          group.position.set(apple.x, apple.y, apple.z);
          group.rotation.set(
            apple.rotX + Math.sin(t * 22 + i) * 0.14,
            0,
            apple.rotZ + Math.cos(t * 24 + i) * 0.14
          );
          group.scale.set(eatScale * crunch, eatScale / crunch, eatScale * crunch);
        }
      } else if (apple.status === 'eaten') {
        if (group) {
          group.visible = false;
        }
        apple.regrowTimer -= safeDt;
        if (apple.regrowTimer <= 0) {
          apple.status = 'hanging';
          apple.tapCount = 0;
          apple.eatProgress = 0;
          apple.shakeTimer = 0;
          apple.isGrabbed = false;
          apple.vx = 0;
          apple.vy = 0;
          apple.vz = 0;
          apple.rotX = 0;
          apple.rotZ = 0;
          apple.x = TREE_WORLD_POS.x + apple.treeLocalPos[0];
          apple.y = TREE_WORLD_POS.y + apple.treeLocalPos[1];
          apple.z = TREE_WORLD_POS.z + apple.treeLocalPos[2];
          regrowScalesRef.current[i] = 0.1;
        }
      }
    }
  });

  const appleDragRef = useRef<{
    id: number;
    lastX: number;
    lastZ: number;
    lastT: number;
    vx: number;
    vz: number;
  } | null>(null);

  const handleApplePointerDown = (index: number) => (event: ThreeEvent<PointerEvent>) => {
    if (!isPrimaryPress(event) || !canInteract()) return;
    const apple = yardStateRef.current.apples[index];
    if (!apple) return;

    if (apple.status === 'hanging') {
      event.stopPropagation();
      apple.tapCount += 1;
      apple.shakeTimer = 0.45;
      yardHaptic('appleShake');
      if (apple.tapCount < APPLE_TAPS_TO_DROP) {
        yardHaptic('tap');
      } else {
        yardHaptic('appleDrop');
        apple.status = 'falling';
        apple.vy = 0.8;
        const [targetX, targetZ] = APPLE_LANDING_TARGETS[index % APPLE_LANDING_TARGETS.length];
        const fallHeight = Math.max(0.2, apple.y - APPLE_RADIUS);
        const fallTime = (0.8 + Math.sqrt(0.64 + 2 * 14 * fallHeight)) / 14;
        apple.vx = (targetX - apple.x) / (fallTime * 1.12);
        apple.vz = (targetZ - apple.z) / (fallTime * 1.12);
      }
    } else if (apple.status === 'ground') {
      event.stopPropagation();
      capturePointer(event);
      apple.isGrabbed = true;
      apple.vx = 0;
      apple.vz = 0;
      yardStateRef.current.activeDrag = { kind: 'apple', id: apple.id };
      appleDragRef.current = {
        id: apple.id,
        lastX: apple.x,
        lastZ: apple.z,
        lastT: Date.now(),
        vx: 0,
        vz: 0,
      };
      yardHaptic('tap');
    }
  };

  // Drag a fallen apple around the lawn (releasing flings it with momentum)
  const handleApplePointerMove = (index: number) => (event: ThreeEvent<PointerEvent>) => {
    const drag = appleDragRef.current;
    const active = yardStateRef.current.activeDrag;
    if (!drag || active.kind !== 'apple' || active.id !== index) return;
    const apple = yardStateRef.current.apples[index];
    if (!apple || apple.status !== 'ground') return;
    const point = projectRayToPlane(event.ray, APPLE_RADIUS);
    if (!point) return;

    const now = Date.now();
    const dt = Math.max(0.008, (now - drag.lastT) / 1000);
    const nx = clamp(point[0], APPLE_MIN_X, APPLE_MAX_X);
    const nz = clamp(point[1], APPLE_MIN_Z, APPLE_MAX_Z);
    drag.vx = drag.vx * 0.55 + ((nx - drag.lastX) / dt) * 0.45;
    drag.vz = drag.vz * 0.55 + ((nz - drag.lastZ) / dt) * 0.45;
    apple.rotZ -= (nx - apple.x) / APPLE_RADIUS;
    apple.rotX += (nz - apple.z) / APPLE_RADIUS;
    apple.x = nx;
    apple.z = nz;
    apple.y = APPLE_RADIUS;
    drag.lastX = nx;
    drag.lastZ = nz;
    drag.lastT = now;
  };

  const handleApplePointerUp = (index: number) => (event: ThreeEvent<PointerEvent>) => {
    const drag = appleDragRef.current;
    const active = yardStateRef.current.activeDrag;
    if (!drag || active.kind !== 'apple' || active.id !== index) return;
    const apple = yardStateRef.current.apples[index];
    if (apple) {
      if (apple.status === 'ground') {
        apple.vx = clamp(drag.vx, -4, 4);
        apple.vz = clamp(drag.vz, -4, 4);
      }
      apple.isGrabbed = false;
    }
    appleDragRef.current = null;
    yardStateRef.current.activeDrag = { kind: 'none' };
    releasePointer(event);
  };

  return (
    <group>
      {INITIAL_APPLE_LOCAL_POSITIONS.map((localPos, i) => (
        <group
          key={i}
          ref={(el) => {
            appleGroupRefs.current[i] = el;
          }}
          position={[
            TREE_WORLD_POS.x + localPos[0],
            TREE_WORLD_POS.y + localPos[1],
            TREE_WORLD_POS.z + localPos[2],
          ]}
          onPointerDown={handleApplePointerDown(i)}
          onPointerMove={handleApplePointerMove(i)}
          onPointerUp={handleApplePointerUp(i)}>
          <mesh geometry={appleGeom} castShadow>
            <meshLambertMaterial vertexColors flatShading />
          </mesh>
          <mesh position={[0, 0.28, 0]} rotation={[0, 0, 0.2]}>
            <cylinderGeometry args={[0.028, 0.032, 0.15, 5]} />
            <meshLambertMaterial color="#643e24" flatShading />
          </mesh>
          <mesh position={[0.1, 0.29, 0.02]} rotation={[0.3, 0.2, -0.5]} scale={[1.35, 0.42, 0.85]}>
            <octahedronGeometry args={[0.09, 0]} />
            <meshLambertMaterial color="#67ad3b" flatShading />
          </mesh>
          {/* Generous invisible hit-target sphere for effortless mobile taps */}
          <mesh>
            <sphereGeometry args={[0.42, 10, 8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Iconic faceted N64 apple tree with base rock and interactive swaying tire swing.
 */
function AppleTreeAndSwing({
  yardStateRef,
}: {
  yardStateRef: MutableRefObject<YardInteractionState>;
}) {
  const swingPivotRef = useRef<THREE.Group>(null);
  const tireSeatAnchorRef = useRef<THREE.Group>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const swingDragRef = useRef<{ lastAngle: number; lastT: number; vel: number } | null>(null);

  const geoms = useMemo(() => {
    const trunk = createFacetedGeometry(new THREE.CylinderGeometry(0.32, 0.52, 2.35, 7), 0x7c4e2e, {
      variance: 0.07,
      seed: 410,
      topTintHex: 0x8d5b37,
      bottomTintHex: 0x5c3720,
      displace: 0.04,
    });
    const branch = createFacetedGeometry(new THREE.CylinderGeometry(0.14, 0.25, 1.55, 6), 0x784b2c, {
      variance: 0.07,
      seed: 411,
    });
    const canopyMain = createFacetedGeometry(new THREE.IcosahedronGeometry(1.18, 1), 0x5f9637, {
      variance: 0.09,
      seed: 412,
      topTintHex: 0x8bc247,
      bottomTintHex: 0x3b6e28,
      displace: 0.09,
    });
    const canopyLeft = createFacetedGeometry(new THREE.IcosahedronGeometry(0.9, 1), 0x548c32, {
      variance: 0.09,
      seed: 413,
      topTintHex: 0x80b742,
      bottomTintHex: 0x376624,
      displace: 0.08,
    });
    const canopyRight = createFacetedGeometry(new THREE.IcosahedronGeometry(0.82, 1), 0x679e3b, {
      variance: 0.09,
      seed: 414,
      topTintHex: 0x91c64c,
      bottomTintHex: 0x3f712a,
      displace: 0.07,
    });
    const tire = createFacetedGeometry(new THREE.TorusGeometry(0.36, 0.14, 6, 10), 0x3b3d46, {
      variance: 0.06,
      seed: 416,
      topTintHex: 0x4f525d,
      bottomTintHex: 0x26282f,
    });
    const rock = createFacetedGeometry(new THREE.DodecahedronGeometry(0.38, 0), 0x918e94, {
      variance: 0.08,
      seed: 417,
      topTintHex: 0xb1aeb5,
      bottomTintHex: 0x6a676e,
    });
    return { trunk, branch, canopyMain, canopyLeft, canopyRight, tire, rock };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  useFrame(({ clock }, delta) => {
    if (!swingPivotRef.current) return;
    const safeDt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const swing = yardStateRef.current.tireSwing;

    if (swing.pushImpulse !== 0) {
      swing.angularVelZ += swing.pushImpulse;
      swing.pushImpulse = 0;
    }

    if (swing.phase === 'swinging') {
      const targetZ = Math.sin(t * 3.4) * 0.48;
      const targetX = Math.cos(t * 1.7) * 0.14;
      swing.angleZ = THREE.MathUtils.damp(swing.angleZ, targetZ, 6.5, safeDt);
      swing.angleX = THREE.MathUtils.damp(swing.angleX, targetX, 6.5, safeDt);
      swing.angularVelZ = Math.cos(t * 3.4) * 0.48 * 3.4 * 0.35;
    } else if (swing.isGrabbed) {
      swing.angleZ = clamp(swing.angleZ, -0.85, 0.85);
      swing.angleX = THREE.MathUtils.damp(swing.angleX, 0, 5, safeDt);
    } else {
      const breezeZ = swing.phase === 'idle' ? Math.sin(t * 1.45) * 0.085 : 0;
      const breezeX = swing.phase === 'idle' ? Math.cos(t * 0.95) * 0.04 : 0;
      const restoringAccel = -9.5 * Math.sin(swing.angleZ - breezeZ);
      swing.angularVelZ += restoringAccel * safeDt;
      swing.angularVelZ *= Math.exp(-1.35 * safeDt);
      swing.angleZ = clamp(swing.angleZ + swing.angularVelZ * safeDt, -0.9, 0.9);
      swing.angleX = THREE.MathUtils.damp(swing.angleX, breezeX, 4, safeDt);
    }

    swingPivotRef.current.rotation.z = swing.angleZ;
    swingPivotRef.current.rotation.x = swing.angleX;
    swingPivotRef.current.updateWorldMatrix(true, false);

    if (tireSeatAnchorRef.current) {
      tireSeatAnchorRef.current.getWorldPosition(tempSeatVec);
      swing.seatWorldX = tempSeatVec.x;
      swing.seatWorldY = tempSeatVec.y;
      swing.seatWorldZ = tempSeatVec.z;
    }
  });

  const handleSwingPointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (!isPrimaryPress(event) || !canInteract()) return;
    event.stopPropagation();
    capturePointer(event);
    pointerStartRef.current = { x: event.pointer.x, y: event.pointer.y };
    const swing = yardStateRef.current.tireSwing;
    yardStateRef.current.activeDrag = { kind: 'swing' };
    swing.isGrabbed = true;
    swingDragRef.current = { lastAngle: swing.angleZ, lastT: Date.now(), vel: 0 };
    yardHaptic('tap');
  };

  // Pull the tire sideways to swing it; releasing flings it with pendulum momentum
  const handleSwingPointerMove = (event: ThreeEvent<PointerEvent>) => {
    const swing = yardStateRef.current.tireSwing;
    if (yardStateRef.current.activeDrag.kind !== 'swing' || !swing.isGrabbed) return;
    if (swing.phase === 'swinging') return; // Pip is riding — don't fight the ride
    const point = projectRayToPlane(event.ray, TIRE_SWING_PIVOT.y - TIRE_ROPE_LENGTH);
    if (!point) return;

    const pull = clamp((point[0] - TIRE_SWING_PIVOT.x) / TIRE_ROPE_LENGTH, -0.72, 0.72);
    const targetAngle = Math.asin(pull);
    const drag = swingDragRef.current;
    if (drag) {
      const now = Date.now();
      const dt = Math.max(0.008, (now - drag.lastT) / 1000);
      drag.vel = drag.vel * 0.5 + ((targetAngle - drag.lastAngle) / dt) * 0.5;
      drag.lastAngle = targetAngle;
      drag.lastT = now;
    }
    swing.angleZ = targetAngle;
  };

  const handleSwingPointerUp = (event: ThreeEvent<PointerEvent>) => {
    if (yardStateRef.current.activeDrag.kind !== 'swing') return;
    event.stopPropagation();
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    const moved = start ? Math.hypot(event.pointer.x - start.x, event.pointer.y - start.y) : 0;

    const swing = yardStateRef.current.tireSwing;
    swing.isGrabbed = false;
    yardStateRef.current.activeDrag = { kind: 'none' };

    const drag = swingDragRef.current;
    swingDragRef.current = null;
    releasePointer(event);

    if (moved < 0.06) {
      // A quick tap asks Pip to hop on for a joyful ride — unless Pip is too hungry to play.
      if (canPlayHard()) {
        swing.requestRide = true;
        yardHaptic('swingPush');
        yardPlay('swing');
      }
    } else if (drag && swing.phase !== 'swinging') {
      swing.angularVelZ = clamp(drag.vel, -4.2, 4.2);
    }
  };

  return (
    <group position={[TREE_WORLD_POS.x, TREE_WORLD_POS.y, TREE_WORLD_POS.z]}>
      {/* Chunky low-poly trunk */}
      <mesh geometry={geoms.trunk} position={[0, 1.15, 0]} rotation={[0.04, 0.2, -0.08]} castShadow receiveShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>

      {/* Overhanging branch holding the tire swing */}
      <mesh
        geometry={geoms.branch}
        position={[0.62, 2.18, 0.22]}
        rotation={[0.1, 0, -1.1]}
        castShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>

      {/* Multi-cluster faceted green canopy */}
      <mesh geometry={geoms.canopyMain} position={[0.25, 3.32, 0.14]} castShadow receiveShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
      <mesh geometry={geoms.canopyLeft} position={[-0.72, 2.95, -0.1]} castShadow receiveShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
      <mesh geometry={geoms.canopyRight} position={[1.08, 2.84, 0.26]} castShadow receiveShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>

      {/* Interactive tire swing hanging from the overhanging branch */}
      <group ref={swingPivotRef} position={[0.88, 2.34, 0.36]}>
        {/* Braided rope */}
        <mesh position={[0, -0.48, 0]} castShadow>
          <cylinderGeometry args={[0.042, 0.046, 0.96, 6]} />
          <meshLambertMaterial color="#e0bc74" flatShading />
        </mesh>
        {/* Knot around top of tire */}
        <mesh position={[0, -0.92, 0]} castShadow>
          <dodecahedronGeometry args={[0.11, 0]} />
          <meshLambertMaterial color="#cfa75f" flatShading />
        </mesh>
        {/* World-space seat anchor matching exact tire seat position */}
        <group ref={tireSeatAnchorRef} position={[0, -TIRE_ROPE_LENGTH, 0]} />
        {/* Faceted black rubber tire */}
        <mesh geometry={geoms.tire} position={[0, -TIRE_ROPE_LENGTH, 0]} rotation={[0, 0.32, 0]} castShadow>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>
        {/* Generous invisible hit sphere around the tire for tap-to-ride & drag-to-push */}
        <mesh
          position={[0, -TIRE_ROPE_LENGTH, 0]}
          onPointerDown={handleSwingPointerDown}
          onPointerMove={handleSwingPointerMove}
          onPointerUp={handleSwingPointerUp}>
          <sphereGeometry args={[0.62, 10, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* Grey faceted boulder nestled at the roots */}
      <mesh
        geometry={geoms.rock}
        position={[0.42, 0.18, 0.72]}
        scale={[1.25, 0.72, 1.0]}
        castShadow
        receiveShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
    </group>
  );
}

/**
 * Raised wooden strawberry garden bed along the right fence.
 */
function StrawberryBed({ woodTex }: { woodTex: THREE.DataTexture }) {
  const { leafGeom, berryGeom } = useMemo(() => {
    const leaf = createFacetedGeometry(new THREE.IcosahedronGeometry(0.32, 1), 0x4c8a32, {
      variance: 0.09,
      seed: 510,
      topTintHex: 0x72b140,
      bottomTintHex: 0x2f6120,
      displace: 0.05,
    });
    const berry = createFacetedGeometry(new THREE.ConeGeometry(0.135, 0.26, 5), 0xe03b31, {
      variance: 0.06,
      seed: 511,
      topTintHex: 0xeb5244,
      bottomTintHex: 0xa62620,
    });
    return { leafGeom: leaf, berryGeom: berry };
  }, []);

  useEffect(() => {
    return () => {
      leafGeom.dispose();
      berryGeom.dispose();
    };
  }, [leafGeom, berryGeom]);

  const plantZPositions = [-0.82, -0.26, 0.3, 0.84];

  return (
    <group position={[2.48, 0, 1.24]}>
      {/* Wooden planter box frame */}
      <mesh position={[-0.52, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 0.44, 2.48]} />
        <meshLambertMaterial map={woodTex} flatShading />
      </mesh>
      <mesh position={[0.52, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 0.44, 2.48]} />
        <meshLambertMaterial map={woodTex} flatShading />
      </mesh>
      <mesh position={[0, 0.22, -1.18]} castShadow receiveShadow>
        <boxGeometry args={[1.12, 0.44, 0.12]} />
        <meshLambertMaterial map={woodTex} flatShading />
      </mesh>
      <mesh position={[0, 0.22, 1.18]} castShadow receiveShadow>
        <boxGeometry args={[1.12, 0.44, 0.12]} />
        <meshLambertMaterial map={woodTex} flatShading />
      </mesh>

      {/* Corner timber posts */}
      {[
        [-0.53, 0.25, -1.18],
        [0.53, 0.25, -1.18],
        [-0.53, 0.25, 1.18],
        [0.53, 0.25, 1.18],
      ].map(([px, py, pz], i) => (
        <mesh key={i} position={[px, py, pz]} castShadow>
          <boxGeometry args={[0.16, 0.5, 0.16]} />
          <meshLambertMaterial color="#9e6738" flatShading />
        </mesh>
      ))}

      {/* Rich brown soil mound */}
      <mesh position={[0, 0.34, 0]} receiveShadow>
        <boxGeometry args={[0.96, 0.16, 2.26]} />
        <meshLambertMaterial color="#6e4427" flatShading />
      </mesh>

      {/* Lush leafy strawberry plants with white blossoms & plump red strawberries */}
      {plantZPositions.map((pz, idx) => (
        <group key={idx} position={[idx % 2 === 0 ? -0.06 : 0.08, 0.52, pz]}>
          <mesh geometry={leafGeom} scale={[1.25, 0.78, 1.05]} castShadow receiveShadow>
            <meshLambertMaterial vertexColors flatShading />
          </mesh>
          {/* White strawberry blossoms */}
          <group position={[-0.08, 0.24, 0.06]}>
            <mesh>
              <dodecahedronGeometry args={[0.085, 0]} />
              <meshLambertMaterial color="#fffaf0" flatShading />
            </mesh>
            <mesh position={[0, 0.04, 0]}>
              <dodecahedronGeometry args={[0.04, 0]} />
              <meshLambertMaterial color="#f6cc44" flatShading />
            </mesh>
          </group>
          {/* Hanging red strawberries */}
          <mesh
            geometry={berryGeom}
            position={[-0.36, 0.02, 0.16]}
            rotation={[Math.PI, 0.2, 0.26]}
            castShadow>
            <meshLambertMaterial vertexColors flatShading />
          </mesh>
          <mesh
            geometry={berryGeom}
            position={[0.04, 0.0, 0.3]}
            rotation={[Math.PI, -0.35, -0.16]}
            castShadow>
            <meshLambertMaterial vertexColors flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Interactive striped beach ball & cute sprouting seedling with watering bounce.
 */
function SproutAndBall({
  ballStateRef,
  isSproutWateredRef,
  yardStateRef,
}: {
  ballStateRef: MutableRefObject<BeachBallState>;
  isSproutWateredRef: MutableRefObject<boolean>;
  yardStateRef: MutableRefObject<YardInteractionState>;
}) {
  const ballGroupRef = useRef<THREE.Group>(null);
  const ballMeshRef = useRef<THREE.Mesh>(null);
  const ballDragRef = useRef<{
    lastX: number;
    lastZ: number;
    lastT: number;
    vx: number;
    vz: number;
  } | null>(null);
  const sproutRef = useRef<THREE.Group>(null);
  const ballTex = useMemo(() => createBeachBallTexture(), []);

  useEffect(() => {
    return () => {
      ballTex.dispose();
    };
  }, [ballTex]);

  useFrame(({ clock }, delta) => {
    const safeDt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    if (ballGroupRef.current && ballMeshRef.current) {
      const b = ballStateRef.current;
      ballGroupRef.current.position.set(b.x, 0.34, b.z);
      ballMeshRef.current.rotation.set(b.rotX, 0, b.rotZ);
      const isBallGrabbed = yardStateRef.current.activeDrag.kind === 'ball';
      const targetScale = isBallGrabbed ? 1.06 : 1.0;
      const nextScale = THREE.MathUtils.damp(ballMeshRef.current.scale.x, targetScale, 14, safeDt);
      ballMeshRef.current.scale.setScalar(nextScale);
    }
    if (sproutRef.current) {
      const watered = isSproutWateredRef.current;
      const sway = Math.sin(t * (watered ? 6.5 : 2.1)) * (watered ? 0.14 : 0.05);
      const scaleBoost = watered ? 1.08 + Math.sin(t * 9) * 0.05 : 1.0;
      sproutRef.current.rotation.z = sway;
      sproutRef.current.scale.setScalar(scaleBoost);
    }
  });

  const handleBallPointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (!isPrimaryPress(event) || !canInteract()) return;
    event.stopPropagation();
    capturePointer(event);
    const b = ballStateRef.current;
    b.vx = 0;
    b.vz = 0;
    yardStateRef.current.activeDrag = { kind: 'ball' };
    ballDragRef.current = { lastX: b.x, lastZ: b.z, lastT: Date.now(), vx: 0, vz: 0 };
    yardHaptic('tap');
  };

  // Drag the beach ball around the yard; releasing throws it with roll momentum
  const handleBallPointerMove = (event: ThreeEvent<PointerEvent>) => {
    const drag = ballDragRef.current;
    if (!drag || yardStateRef.current.activeDrag.kind !== 'ball') return;
    const point = projectRayToPlane(event.ray, 0.34);
    if (!point) return;

    const b = ballStateRef.current;
    const now = Date.now();
    const dt = Math.max(0.008, (now - drag.lastT) / 1000);
    const nx = clamp(point[0], -2.7, 1.72);
    const nz = clamp(point[1], 0.65, 3.42);
    drag.vx = drag.vx * 0.55 + ((nx - drag.lastX) / dt) * 0.45;
    drag.vz = drag.vz * 0.55 + ((nz - drag.lastZ) / dt) * 0.45;
    b.rotZ -= (nx - b.x) / 0.34;
    b.rotX += (nz - b.z) / 0.34;
    b.x = nx;
    b.z = nz;
    drag.lastX = nx;
    drag.lastZ = nz;
    drag.lastT = now;
  };

  const handleBallPointerUp = (event: ThreeEvent<PointerEvent>) => {
    const drag = ballDragRef.current;
    if (!drag || yardStateRef.current.activeDrag.kind !== 'ball') return;
    const b = ballStateRef.current;
    b.vx = clamp(drag.vx, -5.5, 5.5);
    b.vz = clamp(drag.vz, -5.5, 5.5);
    if (Math.hypot(b.vx, b.vz) > 1.2) {
      yardHaptic('ballThrow');
      yardPlay('fetch');
    }
    ballDragRef.current = null;
    yardStateRef.current.activeDrag = { kind: 'none' };
    releasePointer(event);
  };

  return (
    <group>
      {/* Striped red-and-cream beach ball with generous touch target */}
      <group ref={ballGroupRef} position={[1.56, 0.34, 2.15]}>
        <mesh ref={ballMeshRef} castShadow receiveShadow>
          <icosahedronGeometry args={[0.34, 1]} />
          <meshLambertMaterial map={ballTex} flatShading />
        </mesh>
        <mesh
          onPointerDown={handleBallPointerDown}
          onPointerMove={handleBallPointerMove}
          onPointerUp={handleBallPointerUp}>
          <sphereGeometry args={[0.52, 10, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* Sprouting green seedling in dirt mound */}
      <group position={[SPROUT_POS.x, 0, SPROUT_POS.z]}>
        {/* Dirt patch */}
        <mesh position={[0, 0.03, 0]} scale={[1.25, 0.35, 1.0]} receiveShadow>
          <dodecahedronGeometry args={[0.32, 0]} />
          <meshLambertMaterial color="#7b4d2b" flatShading />
        </mesh>
        {/* Animated sprouting stem + two leaves */}
        <group ref={sproutRef} position={[0, 0.06, 0]}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.036, 0.28, 5]} />
            <meshLambertMaterial color="#5ea83a" flatShading />
          </mesh>
          <mesh position={[-0.12, 0.27, 0.02]} rotation={[0.2, 0.2, 0.55]} scale={[1.3, 0.42, 0.85]} castShadow>
            <octahedronGeometry args={[0.12, 0]} />
            <meshLambertMaterial color="#7bd44c" flatShading />
          </mesh>
          <mesh position={[0.13, 0.29, -0.02]} rotation={[-0.15, -0.3, -0.5]} scale={[1.35, 0.42, 0.85]} castShadow>
            <octahedronGeometry args={[0.12, 0]} />
            <meshLambertMaterial color="#8ae055" flatShading />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export function YardProps({ ballStateRef, isSproutWateredRef, yardStateRef }: YardPropsComponentProps) {
  const resources = useMemo(() => {
    const grassTex = createGrassTexture();
    const fenceWoodTex = createWoodPlankTexture(0xd19453);
    const bedWoodTex = createWoodPlankTexture(0xb07542);
    const sidewalkTex = createSidewalkTexture();
    const stoneGeom = createFacetedGeometry(new THREE.CylinderGeometry(0.36, 0.4, 0.09, 7), 0xb0a3a8, {
      variance: 0.06,
      seed: 610,
      topTintHex: 0xc2b6bc,
      bottomTintHex: 0x8f8288,
    });
    const fgBushGeom = createFacetedGeometry(new THREE.IcosahedronGeometry(0.45, 1), 0x4f8a34, {
      variance: 0.08,
      seed: 611,
      topTintHex: 0x76b442,
      bottomTintHex: 0x336222,
    });
    return { grassTex, fenceWoodTex, bedWoodTex, sidewalkTex, stoneGeom, fgBushGeom };
  }, []);

  useEffect(() => {
    return () => {
      resources.grassTex.dispose();
      resources.fenceWoodTex.dispose();
      resources.bedWoodTex.dispose();
      resources.sidewalkTex.dispose();
      resources.stoneGeom.dispose();
      resources.fgBushGeom.dispose();
    };
  }, [resources]);

  return (
    <group>
      {/* Checkered sunlit grass yard lawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, -0.15]} receiveShadow>
        <planeGeometry args={[6.9, 8.4]} />
        <meshLambertMaterial map={resources.grassTex} />
      </mesh>

      {/* Stone sidewalk pavers outside the front fence */}
      <mesh position={[0, 0.015, 4.95]} receiveShadow>
        <boxGeometry args={[9.4, 0.06, 1.55]} />
        <meshLambertMaterial map={resources.sidewalkTex} flatShading />
      </mesh>

      {/* ================= PERIMETER PICKET FENCE & GREEN GATE ================= */}
      {/* Front-left fence run (left of gate) */}
      <PicketFenceRun position={[-1.4, 0, 4.0]} length={3.92} woodTex={resources.fenceWoodTex} />
      {/* Front-right sage-green arched garden gate */}
      <GardenGate position={[1.42, 0, 4.0]} yardStateRef={yardStateRef} />
      {/* Short front-right fence cap beside gate */}
      <PicketFenceRun position={[2.86, 0, 4.0]} length={1.08} woodTex={resources.fenceWoodTex} />

      {/* Left fence run */}
      <PicketFenceRun
        position={[-3.38, 0, -0.15]}
        rotationY={Math.PI / 2}
        length={8.3}
        woodTex={resources.fenceWoodTex}
      />
      {/* Right fence run */}
      <PicketFenceRun
        position={[3.38, 0, -0.15]}
        rotationY={-Math.PI / 2}
        length={8.3}
        woodTex={resources.fenceWoodTex}
      />
      {/* Back fence behind cottage & garden */}
      <PicketFenceRun
        position={[0, 0, -4.3]}
        rotationY={Math.PI}
        length={6.78}
        woodTex={resources.fenceWoodTex}
      />

      {/* ================= FOREGROUND FLOWERS OUTSIDE FRONT FENCE ================= */}
      <group position={[-2.45, 0, 4.38]}>
        <mesh geometry={resources.fgBushGeom} position={[0, 0.22, 0]} scale={[1.4, 0.72, 0.9]} castShadow>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>
        <FlowerCluster position={[-0.25, 0.34, 0.25]} scale={1.15} petalColor="#f6cddb" />
        <FlowerCluster position={[0.25, 0.28, 0.32]} scale={1.05} petalColor="#fff6f2" />
        <FlowerCluster position={[0.02, 0.42, 0.05]} scale={1.0} petalColor="#f5c3d4" />
      </group>
      <group position={[3.05, 0, 4.44]}>
        <mesh geometry={resources.fgBushGeom} position={[0, 0.2, 0]} scale={[1.15, 0.68, 0.88]} castShadow>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>
        <FlowerCluster position={[-0.12, 0.32, 0.22]} scale={1.05} petalColor="#f6cddb" />
        <FlowerCluster position={[0.26, 0.26, 0.14]} scale={0.95} petalColor="#fff6f2" />
      </group>

      {/* ================= STEPPING STONES FROM PORCH INTO YARD ================= */}
      {[
        { pos: [0.42, 0.03, 0.62] as [number, number, number], scale: [1.1, 1, 0.85] as [number, number, number], rot: 0.2 },
        { pos: [-0.06, 0.03, 1.15] as [number, number, number], scale: [1.0, 1, 0.8] as [number, number, number], rot: -0.35 },
        { pos: [-0.54, 0.03, 1.62] as [number, number, number], scale: [0.92, 1, 0.78] as [number, number, number], rot: 0.5 },
      ].map((s, i) => (
        <mesh
          key={i}
          geometry={resources.stoneGeom}
          position={s.pos}
          rotation={[0, s.rot, 0]}
          scale={s.scale}
          receiveShadow>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>
      ))}

      {/* ================= HERO YARD FEATURES ================= */}
      <AppleTreeAndSwing yardStateRef={yardStateRef} />
      <InteractiveApples yardStateRef={yardStateRef} />
      <StrawberryBed woodTex={resources.bedWoodTex} />
      <SproutAndBall
        ballStateRef={ballStateRef}
        isSproutWateredRef={isSproutWateredRef}
        yardStateRef={yardStateRef}
      />

      {/* ================= SCATTERED LAWN FLOWERS & GRASS TUFTS ================= */}
      <FlowerCluster position={[-2.35, 0, 2.75]} scale={0.9} petalColor="#f7d3df" />
      <FlowerCluster position={[-1.95, 0, 3.05]} scale={0.95} petalColor="#f8dce6" />
      <FlowerCluster position={[1.18, 0, 1.48]} scale={0.68} petalColor="#fff9f4" />
      <FlowerCluster position={[1.45, 0, 1.32]} scale={0.62} petalColor="#fff9f4" />

      <GrassTuft position={[-0.78, 0, 0.75]} scale={1.15} rotationY={0.4} />
      <GrassTuft position={[-2.52, 0, 3.35]} scale={0.95} rotationY={1.1} />
      <GrassTuft position={[1.95, 0, 3.12]} scale={1.05} rotationY={2.0} />
      <GrassTuft position={[1.12, 0, 0.42]} scale={0.85} rotationY={0.7} />
      <GrassTuft position={[-1.45, 0, 2.4]} scale={0.9} rotationY={2.7} />
    </group>
  );
}
