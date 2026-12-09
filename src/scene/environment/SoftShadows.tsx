import { useFrame } from '@react-three/fiber';
import { type MutableRefObject, useRef } from 'react';
import * as THREE from 'three';

import { type BeachBallState } from '../entities/pipAI';

/** Ground shading colour: a deep moss green, so shadows read as shade on grass, not grey. */
const SHADOW_COLOR = '#1f3512';
/** Just above the lawn (y 0.002), below anything standing on it. */
const SHADOW_Y = 0.008;

let blobTexture: THREE.DataTexture | null = null;

/**
 * One shared 64×64 radial falloff (soft in the middle, fading to nothing at the edge), built
 * in JS so it costs no download. Every blob shadow in the yard reuses it.
 */
export function getBlobTexture(): THREE.DataTexture {
  if (blobTexture) return blobTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const r = Math.min(1, Math.sqrt(dx * dx + dy * dy) * 2);
      // Dense core, long soft tail.
      const alpha = Math.pow(1 - THREE.MathUtils.smoothstep(r, 0.05, 1), 1.6);
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(alpha * 255);
    }
  }
  blobTexture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  blobTexture.magFilter = THREE.LinearFilter;
  blobTexture.minFilter = THREE.LinearFilter;
  blobTexture.needsUpdate = true;
  return blobTexture;
}

type BlobShadowProps = {
  x: number;
  z: number;
  /** World size of the shadow along X and Z. */
  width: number;
  depth: number;
  opacity?: number;
  rotationY?: number;
};

/** A soft contact shadow on the ground: a single transparent quad, no shadow maps. */
export function BlobShadow({ x, z, width, depth, opacity = 0.35, rotationY = 0 }: BlobShadowProps) {
  return (
    <mesh position={[x, SHADOW_Y, z]} rotation={[-Math.PI / 2, 0, rotationY]} scale={[width, depth, 1]} renderOrder={1}>
      <planeGeometry args={[1, 1]} />
      <BlobShadowMaterial opacity={opacity} />
    </mesh>
  );
}

export function BlobShadowMaterial({ opacity }: { opacity: number }) {
  return (
    <meshBasicMaterial
      map={getBlobTexture()}
      color={SHADOW_COLOR}
      transparent
      opacity={opacity}
      depthWrite={false}
      polygonOffset
      polygonOffsetFactor={-2}
    />
  );
}

/**
 * Grounding shade under the big static things: the cottage, the apple tree's canopy, the
 * strawberry bed. Static meshes, so they cost one cheap draw each and never update.
 */
export function StaticYardShadows() {
  return (
    <group>
      {/* Cottage + porch: a wide soft pool, nudged away from the low front-right sun */}
      <BlobShadow x={0.2} z={-2.6} width={7.2} depth={5.2} opacity={0.32} />
      {/* Apple tree canopy shade (the swing hangs through it) */}
      <BlobShadow x={-2.7} z={0.55} width={3.4} depth={3.0} opacity={0.42} />
      {/* Strawberry planter */}
      <BlobShadow x={2.42} z={1.18} width={1.7} depth={2.7} opacity={0.28} />
      {/* Porch-step stones get a hint so they don't float */}
      <BlobShadow x={-0.06} z={1.15} width={1.0} depth={0.75} opacity={0.18} />
    </group>
  );
}

/** Follows the beach ball as it rolls. */
export function BallShadow({ ballStateRef }: { ballStateRef: MutableRefObject<BeachBallState> }) {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const ball = ballStateRef.current;
    meshRef.current?.position.set(ball.x, SHADOW_Y + 0.001, ball.z);
  });
  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} scale={[0.82, 0.82, 1]} renderOrder={1}>
      <planeGeometry args={[1, 1]} />
      <BlobShadowMaterial opacity={0.42} />
    </mesh>
  );
}
