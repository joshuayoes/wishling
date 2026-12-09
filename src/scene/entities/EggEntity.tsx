import { useFrame } from '@react-three/fiber';
import { type MutableRefObject, useMemo, useRef } from 'react';
import * as THREE from 'three';

interface EggEntityProps {
  /** Where the egg rests; the 'pip' camera looks here while nothing has hatched. */
  focusRef?: MutableRefObject<THREE.Vector3>;
}

const EGG_POSITION = new THREE.Vector3(-0.14, 0, 2.18);

/**
 * The unhatched Wishling: a faceted speckled egg on a flat stepping stone,
 * idling with a small wobble. Shown during setup instead of Pip.
 */
export function EggEntity({ focusRef }: EggEntityProps) {
  const eggRef = useRef<THREE.Group>(null);

  const geoms = useMemo(() => {
    const shell = new THREE.IcosahedronGeometry(0.42, 1);
    const speck = new THREE.IcosahedronGeometry(0.05, 0);
    const stone = new THREE.CylinderGeometry(0.62, 0.7, 0.1, 9);
    return { shell, speck, stone };
  }, []);

  const speckPositions = useMemo<Array<[number, number, number]>>(
    () => [
      [0.2, 0.25, 0.32],
      [-0.26, 0.05, 0.3],
      [0.05, -0.12, 0.4],
      [-0.1, 0.38, 0.22],
      [0.33, -0.02, 0.2],
    ],
    []
  );

  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime();
    focusRef?.current.set(EGG_POSITION.x, 0.55, EGG_POSITION.z);
    if (!eggRef.current) return;
    // Quiet rocking, with a stronger "something's in here" shake every few seconds.
    const burst = Math.max(0, Math.sin(elapsed * 0.9)) ** 12;
    eggRef.current.rotation.z = Math.sin(elapsed * 2.1) * 0.05 + Math.sin(elapsed * 22) * 0.12 * burst;
    eggRef.current.rotation.x = Math.cos(elapsed * 1.7) * 0.03;
  });

  return (
    <group position={EGG_POSITION}>
      <mesh geometry={geoms.stone} position={[0, 0.05, 0]} receiveShadow castShadow>
        <meshLambertMaterial color="#a9a49a" flatShading />
      </mesh>
      <group ref={eggRef} position={[0, 0.1, 0]}>
        <group position={[0, 0.48, 0]} scale={[0.9, 1.18, 0.9]}>
          <mesh geometry={geoms.shell} castShadow>
            <meshLambertMaterial color="#f4e6cc" flatShading />
          </mesh>
          {speckPositions.map((position, index) => (
            <mesh key={index} geometry={geoms.speck} position={position}>
              <meshLambertMaterial color="#c9956a" flatShading />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
