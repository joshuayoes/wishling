import { type ThreeEvent } from '@react-three/fiber';
import type * as THREE from 'three';

/**
 * Shared pointer helpers for the interactive yard (petting, dragging the ball,
 * apples, and tire swing). All interaction handlers are defensive about the
 * web vs native pointer event differences in React Three Fiber.
 */

export function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** True for a left-click / primary touch press (ignores right & middle mouse buttons). */
export function isPrimaryPress(event: ThreeEvent<PointerEvent>): boolean {
  const button = (event as unknown as { button?: number }).button;
  return button === undefined || button === 0;
}

/**
 * Projects the event ray onto a horizontal world plane at the given height.
 * Returns the [x, z] world coordinates, or null when the ray runs parallel.
 */
export function projectRayToPlane(ray: THREE.Ray, planeY: number): [number, number] | null {
  const dy = ray.direction.y;
  if (Math.abs(dy) < 1e-5) return null;
  const t = (planeY - ray.origin.y) / dy;
  if (t < 0) return null;
  return [ray.origin.x + ray.direction.x * t, ray.origin.z + ray.direction.z * t];
}

/** Captures the pointer so move/up events keep flowing to this mesh even off-target. */
export function capturePointer(event: ThreeEvent<PointerEvent>): void {
  const target = event.target as unknown as { setPointerCapture?: (id: number) => void };
  try {
    target.setPointerCapture?.(event.pointerId);
  } catch {
    // Pointer capture is best-effort (synthetic events may not support it)
  }
}

export function releasePointer(event: ThreeEvent<PointerEvent>): void {
  const target = event.target as unknown as { releasePointerCapture?: (id: number) => void };
  try {
    target.releasePointerCapture?.(event.pointerId);
  } catch {
    // Pointer capture is best-effort (synthetic events may not support it)
  }
}
