import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

/**
 * What the domain layer tells the 3D scene about Pip's health.
 * Held in a ref so changing it never re-renders the Canvas; useFrame reads it each tick.
 */
export type PipCondition = {
  /** 0 = just fed, 1 = about to die. Drives droop, desaturation and slowness continuously. */
  hunger: number;
  isDead: boolean;
};

/**
 * 'yard' frames the whole diorama; 'pip' follows Pip; 'closeup' is a mid-distance shot of the
 * egg (then Pip) from a steeper angle that clears the fence, lifted into the area above a
 * bottom card. Setup uses 'closeup'.
 */
export type SceneCameraMode = 'yard' | 'pip' | 'closeup';

/** egg: before hatching (setup); pet: alive (the egg hatches when it changes egg → pet); memorial: a headstone. */
export type ScenePhase = 'egg' | 'pet' | 'memorial';

export const HEALTHY_CONDITION: PipCondition = { hunger: 0, isDead: false };

/** Grey-blue multiplier applied to Pip's vertex colours as hunger rises. */
export const SICK_TINT = new THREE.Color('#8f979c');
export const WHITE = new THREE.Color('#ffffff');

/** Reports frames-per-second once a second. Spike-only instrumentation. */
export function FpsProbe({ onFps }: { onFps: (framesPerSecond: number) => void }) {
  const frameCountRef = useRef(0);
  const elapsedRef = useRef(0);
  useFrame((_, delta) => {
    frameCountRef.current += 1;
    elapsedRef.current += delta;
    if (elapsedRef.current >= 1) {
      onFps(Math.round(frameCountRef.current / elapsedRef.current));
      frameCountRef.current = 0;
      elapsedRef.current = 0;
    }
  });
  return null;
}
