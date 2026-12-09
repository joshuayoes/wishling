import { useFrame } from '@react-three/fiber';
import { type MutableRefObject, useMemo } from 'react';
import * as THREE from 'three';

interface TombstoneEntityProps {
  /** The 'pip' camera looks here once the pet is gone. */
  focusRef?: MutableRefObject<THREE.Vector3>;
}

const GRAVE_POSITION = new THREE.Vector3(-0.14, 0, 2.18);

/**
 * The memorial: a rounded headstone over a low mound with a few flowers, where the egg once sat.
 * Shown in place of Pip after it dies.
 */
export function TombstoneEntity({ focusRef }: TombstoneEntityProps) {
  const geoms = useMemo(() => {
    const slab = new THREE.BoxGeometry(0.56, 0.5, 0.14);
    const cap = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 12, 1, false, 0, Math.PI);
    const mound = new THREE.SphereGeometry(0.5, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    const petal = new THREE.IcosahedronGeometry(0.06, 0);
    const stem = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4);
    return { slab, cap, mound, petal, stem };
  }, []);

  const flowers = useMemo<Array<{ position: [number, number, number]; color: string }>>(
    () => [
      { position: [-0.3, 0.16, 0.34], color: '#f3d36b' },
      { position: [0.06, 0.2, 0.42], color: '#f2f2f2' },
      { position: [0.32, 0.14, 0.3], color: '#e98fa6' },
    ],
    []
  );

  useFrame(() => {
    focusRef?.current.set(GRAVE_POSITION.x, 0.45, GRAVE_POSITION.z);
  });

  return (
    <group position={GRAVE_POSITION}>
      <mesh geometry={geoms.mound} scale={[1, 0.32, 0.8]} position={[0, 0, 0.12]} receiveShadow castShadow>
        <meshLambertMaterial color="#6b4a2f" flatShading />
      </mesh>
      <group position={[0, 0, -0.2]} rotation={[-0.06, 0, 0.03]}>
        <mesh geometry={geoms.slab} position={[0, 0.25, 0]} castShadow receiveShadow>
          <meshLambertMaterial color="#9a978f" flatShading />
        </mesh>
        <mesh geometry={geoms.cap} position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2]} castShadow>
          <meshLambertMaterial color="#9a978f" flatShading />
        </mesh>
      </group>
      {flowers.map((flower, index) => (
        <group key={index} position={flower.position}>
          <mesh geometry={geoms.stem} position={[0, -0.08, 0]}>
            <meshLambertMaterial color="#3f7a35" flatShading />
          </mesh>
          <mesh geometry={geoms.petal}>
            <meshLambertMaterial color={flower.color} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}
