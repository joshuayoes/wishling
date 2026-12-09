import { useFrame } from '@react-three/fiber';
import { type MutableRefObject, useMemo, useRef } from 'react';
import * as THREE from 'three';

import {
  crackProgress,
  hatchShake,
  reducedMotionEggOpacity,
  secondsSinceBurst,
} from '../hatchTimeline';

interface EggEntityProps {
  /** Where the egg rests; the camera looks here while nothing has hatched. */
  focusRef?: MutableRefObject<THREE.Vector3>;
  /**
   * Seconds since the hatch began, or null while the egg is just waiting. Owned by the scene's
   * hatch director so the egg, Pip's pop and the haptics share one clock.
   */
  hatchClockRef?: MutableRefObject<number | null>;
  /** Reduce Motion: no wobble or burst, the egg just fades away. */
  reducedMotion?: boolean;
}

export const EGG_POSITION = new THREE.Vector3(-0.14, 0, 2.18);

/** Shell centre inside the egg's group (stone top + half the shell). */
const SHELL_CENTER_Y = 0.58;
const SHELL_SCALE: [number, number, number] = [0.9, 1.18, 0.9];
const GRAVITY = 9.5;
/** Centre height of the tossed top half once it lands dome-up on the grass, like a little cap. */
const REST_Y = 0.03;
/** The top half tumbles one full turn in the air and lands with a slight lean. */
const TOP_LANDED_ROLL = Math.PI * 2 + 0.22;

const LEAF_COLORS = ['#6fbf4a', '#8fd65a', '#f4d35e', '#ffffff'];
const CONFETTI_COUNT = 14;

type Particle = { vx: number; vy: number; vz: number; spin: number; color: string };

/** Deterministic little burst of leaves and sparkles (no Math.random, so it's the same every time). */
function makeConfetti(): Array<Particle> {
  return Array.from({ length: CONFETTI_COUNT }, (_, index) => {
    const angle = (index / CONFETTI_COUNT) * Math.PI * 2 + (index % 3) * 0.4;
    const speed = 1.1 + (index % 4) * 0.35;
    return {
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed * 0.8 + 0.4,
      vy: 2.4 + (index % 5) * 0.35,
      spin: 6 + (index % 4) * 3,
      color: LEAF_COLORS[index % LEAF_COLORS.length],
    };
  });
}

/** A zigzag crack around the front of the shell, as short segments (in the shell's unscaled space). */
function makeCrackSegments(): Array<{ position: THREE.Vector3; quaternion: THREE.Quaternion; length: number }> {
  const points: Array<THREE.Vector3> = [];
  const steps = 7;
  for (let index = 0; index < steps; index++) {
    const angle = -1.25 + (index / (steps - 1)) * 2.5;
    const y = index % 2 === 0 ? 0.03 : -0.05;
    const radius = Math.sqrt(Math.max(0, 0.43 * 0.43 - y * y));
    points.push(new THREE.Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius));
  }
  const along = new THREE.Vector3(1, 0, 0);
  return points.slice(1).map((end, index) => {
    const start = points[index];
    const direction = end.clone().sub(start);
    return {
      position: start.clone().add(end).multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(along, direction.clone().normalize()),
      length: direction.length(),
    };
  });
}

/**
 * The unhatched Wishling: a faceted speckled egg on a flat stepping stone, idling with a small
 * wobble. When the hatch clock starts it rocks harder, cracks, and bursts into two shell halves
 * with a puff of leaves; the halves stay on the grass beside the nest afterwards.
 */
export function EggEntity({ focusRef, hatchClockRef, reducedMotion = false }: EggEntityProps) {
  const eggRef = useRef<THREE.Group>(null);
  const wholeShellRef = useRef<THREE.Group>(null);
  const cracksRef = useRef<THREE.Group>(null);
  const topHalfRef = useRef<THREE.Group>(null);
  const bottomHalfRef = useRef<THREE.Group>(null);
  const confettiRef = useRef<THREE.Group>(null);
  const flashRef = useRef<THREE.Mesh>(null);
  const flashLightRef = useRef<THREE.PointLight>(null);
  const shellMaterialsRef = useRef<Array<THREE.MeshLambertMaterial>>([]);

  const geoms = useMemo(() => {
    const shell = new THREE.IcosahedronGeometry(0.42, 1);
    const speck = new THREE.IcosahedronGeometry(0.05, 0);
    const stone = new THREE.CylinderGeometry(0.62, 0.7, 0.1, 9);
    // Open hemispheres for the burst (low segment counts keep them faceted like the rest).
    const topHalf = new THREE.SphereGeometry(0.42, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    const bottomHalf = new THREE.SphereGeometry(0.42, 9, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const crack = new THREE.BoxGeometry(1, 0.03, 0.03);
    const leaf = new THREE.TetrahedronGeometry(0.06, 0);
    const flash = new THREE.IcosahedronGeometry(0.5, 1);
    return { shell, speck, stone, topHalf, bottomHalf, crack, leaf, flash };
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
  const crackSegments = useMemo(makeCrackSegments, []);
  const confetti = useMemo(makeConfetti, []);

  const registerShellMaterial = (material: THREE.MeshLambertMaterial | null) => {
    if (material && !shellMaterialsRef.current.includes(material)) shellMaterialsRef.current.push(material);
  };

  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime();
    const hatchT = hatchClockRef?.current ?? null;
    if (hatchT === null) focusRef?.current.set(EGG_POSITION.x, 0.55, EGG_POSITION.z);
    if (!eggRef.current) return;

    if (hatchT === null) {
      // Quiet rocking, with a stronger "something's in here" shake every few seconds.
      const burst = Math.max(0, Math.sin(elapsed * 0.9)) ** 12;
      eggRef.current.rotation.z = Math.sin(elapsed * 2.1) * 0.05 + Math.sin(elapsed * 22) * 0.12 * burst;
      eggRef.current.rotation.x = Math.cos(elapsed * 1.7) * 0.03;
      return;
    }

    if (reducedMotion) {
      // Just fade the egg out; Pip is already standing in the nest.
      const opacity = reducedMotionEggOpacity(hatchT);
      eggRef.current.rotation.set(0, 0, 0);
      for (const material of shellMaterialsRef.current) {
        material.transparent = true;
        material.opacity = opacity;
      }
      if (wholeShellRef.current) wholeShellRef.current.visible = opacity > 0.01;
      return;
    }

    const sinceBurst = secondsSinceBurst(hatchT);
    eggRef.current.rotation.z = hatchShake(hatchT);
    eggRef.current.rotation.x = 0;

    // Cracks spread segment by segment across the front of the shell.
    if (cracksRef.current) {
      const shown = crackProgress(hatchT) * crackSegments.length;
      cracksRef.current.children.forEach((segment, index) => {
        const grow = Math.min(1, Math.max(0, shown - index));
        segment.visible = grow > 0;
        segment.scale.x = crackSegments[index].length * grow;
      });
    }

    const hasBurst = sinceBurst !== null;
    if (wholeShellRef.current) wholeShellRef.current.visible = !hasBurst;
    if (topHalfRef.current) topHalfRef.current.visible = hasBurst;
    if (bottomHalfRef.current) bottomHalfRef.current.visible = hasBurst;
    if (!hasBurst) {
      if (confettiRef.current) confettiRef.current.visible = false;
      if (flashRef.current) flashRef.current.visible = false;
      if (flashLightRef.current) flashLightRef.current.intensity = 0;
      return;
    }

    // Top half: tossed up and back-left, one tumble, then resting dome-up on the grass.
    if (topHalfRef.current) {
      const flightY = SHELL_CENTER_Y + 2.4 * sinceBurst - 0.5 * GRAVITY * sinceBurst * sinceBurst;
      const landed = flightY <= REST_Y && sinceBurst > 0.2;
      const travel = Math.min(sinceBurst, landed ? landingTime() : sinceBurst);
      topHalfRef.current.position.set(-0.75 * travel, Math.max(REST_Y, flightY), -0.25 * travel);
      topHalfRef.current.rotation.set(0, 0.6, landed ? TOP_LANDED_ROLL : Math.min(TOP_LANDED_ROLL, sinceBurst * 9));
    }
    // Bottom half: rocks back and tips onto its side, like a cup knocked over.
    if (bottomHalfRef.current) {
      const tip = easeOutCubic(Math.min(1, sinceBurst / 0.45));
      bottomHalfRef.current.position.set(0.55 * tip, SHELL_CENTER_Y - 0.2 * tip, 0.1 * tip);
      bottomHalfRef.current.rotation.set(0, -0.4, -1.15 * tip);
    }

    // Leaf and sparkle confetti: up, out, a little spin, then shrink away.
    if (confettiRef.current) {
      const life = 1.1;
      confettiRef.current.visible = sinceBurst < life;
      confettiRef.current.children.forEach((piece, index) => {
        const particle = confetti[index];
        const time = sinceBurst;
        piece.position.set(
          particle.vx * time,
          SHELL_CENTER_Y + particle.vy * time - 0.5 * GRAVITY * 0.6 * time * time,
          particle.vz * time
        );
        piece.rotation.set(time * particle.spin, time * particle.spin * 0.7, 0);
        piece.scale.setScalar(Math.max(0.001, 1 - time / life));
      });
    }

    // A soft flash of light at the moment it bursts.
    const flash = Math.max(0, 1 - sinceBurst / 0.35);
    if (flashRef.current) {
      flashRef.current.visible = flash > 0;
      flashRef.current.scale.setScalar(0.4 + (1 - flash) * 1.8);
      (flashRef.current.material as THREE.MeshBasicMaterial).opacity = flash * 0.75;
    }
    if (flashLightRef.current) flashLightRef.current.intensity = flash * 6;
  });

  return (
    <group position={EGG_POSITION}>
      <mesh geometry={geoms.stone} position={[0, 0.05, 0]} receiveShadow castShadow>
        <meshLambertMaterial color="#a9a49a" flatShading />
      </mesh>
      <group ref={eggRef} position={[0, 0.1, 0]}>
        <group ref={wholeShellRef} position={[0, 0.48, 0]} scale={SHELL_SCALE}>
          <mesh geometry={geoms.shell} castShadow>
            <meshLambertMaterial ref={registerShellMaterial} color="#f4e6cc" flatShading />
          </mesh>
          {speckPositions.map((position, index) => (
            <mesh key={index} geometry={geoms.speck} position={position}>
              <meshLambertMaterial ref={registerShellMaterial} color="#c9956a" flatShading />
            </mesh>
          ))}
          <group ref={cracksRef}>
            {crackSegments.map((segment, index) => (
              <mesh
                key={index}
                geometry={geoms.crack}
                position={segment.position}
                quaternion={segment.quaternion}
                visible={false}>
                <meshBasicMaterial color="#5b3a22" />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* After the burst: two shell halves (in the egg group's space, before its offset). */}
      <group ref={topHalfRef} visible={false} scale={SHELL_SCALE}>
        <mesh geometry={geoms.topHalf} castShadow>
          <meshLambertMaterial color="#f4e6cc" flatShading side={THREE.DoubleSide} />
        </mesh>
      </group>
      <group ref={bottomHalfRef} visible={false} scale={SHELL_SCALE}>
        <mesh geometry={geoms.bottomHalf} castShadow>
          <meshLambertMaterial color="#f4e6cc" flatShading side={THREE.DoubleSide} />
        </mesh>
      </group>

      <group ref={confettiRef} visible={false}>
        {confetti.map((particle, index) => (
          <mesh key={index} geometry={geoms.leaf}>
            <meshLambertMaterial color={particle.color} flatShading />
          </mesh>
        ))}
      </group>
      <mesh ref={flashRef} geometry={geoms.flash} position={[0, SHELL_CENTER_Y, 0]} visible={false}>
        <meshBasicMaterial color="#fffbe6" transparent opacity={0} depthWrite={false} />
      </mesh>
      <pointLight ref={flashLightRef} position={[0, SHELL_CENTER_Y + 0.3, 0.4]} color="#fff3c4" intensity={0} distance={4} />
    </group>
  );
}

/** When the tossed top half comes back down to the grass (solves the flight parabola). */
function landingTime(): number {
  const velocity = 2.4;
  const drop = SHELL_CENTER_Y - REST_Y;
  return (velocity + Math.sqrt(velocity * velocity + 2 * GRAVITY * drop)) / GRAVITY;
}

function easeOutCubic(x: number): number {
  return 1 - (1 - x) ** 3;
}
