import type { YardHapticKind } from './yardInteractionState';

/**
 * The hatch, in seconds from the moment the egg starts to go (about 2.9 s in all):
 * wobble (three growing shakes) → crack (lines spread, a held breath) → burst (shell halves fly,
 * leaf confetti, a soft flash) → Pip pops up from the nest with one small, damped settle.
 */
export const HATCH_TIMELINE = {
  /** Start of each shake, and how hard it rocks (radians). */
  shakes: [
    { at: 0.1, amplitude: 0.1 },
    { at: 0.5, amplitude: 0.16 },
    { at: 0.9, amplitude: 0.24 },
  ],
  shakeSeconds: 0.3,
  crackAt: 1.3,
  crackSeconds: 0.3,
  burstAt: 1.85,
  /** Pip starts growing a beat after the shell clears. */
  popAt: 1.9,
  popSeconds: 0.65,
  /** Pip's size when it first appears, relative to full size. */
  popFrom: 0.6,
  doneAt: 2.9,
  /** Reduce Motion: the egg simply fades while Pip is already there. */
  reducedFadeSeconds: 0.35,
} as const;

/** Side-to-side rock of the egg (radians) at time t. Zero once the shell has burst. */
export function hatchShake(t: number): number {
  for (const shake of HATCH_TIMELINE.shakes) {
    const local = (t - shake.at) / HATCH_TIMELINE.shakeSeconds;
    if (local >= 0 && local < 1) {
      // Two quick swings that die away inside the shake window.
      return Math.sin(local * Math.PI * 4) * (1 - local) * shake.amplitude;
    }
  }
  if (t >= HATCH_TIMELINE.crackAt && t < HATCH_TIMELINE.burstAt) {
    // A small tremble while the cracks spread.
    return Math.sin(t * 70) * 0.025;
  }
  return 0;
}

/** 0 → 1 as the crack lines spread across the shell. */
export function crackProgress(t: number): number {
  return Math.min(1, Math.max(0, (t - HATCH_TIMELINE.crackAt) / HATCH_TIMELINE.crackSeconds));
}

/** Seconds since the burst, or null before it. */
export function secondsSinceBurst(t: number): number | null {
  return t >= HATCH_TIMELINE.burstAt ? t - HATCH_TIMELINE.burstAt : null;
}

/**
 * Pip's size multiplier: hidden (0) before the pop, then 0.6 → 1 with a gentle ease-out-back.
 * The overshoot is about 3%, a single small settle with no wobble afterwards.
 */
export function pipArrivalScale(t: number, reducedMotion = false): number {
  if (reducedMotion) return 1;
  if (t < HATCH_TIMELINE.popAt) return 0;
  const progress = Math.min(1, (t - HATCH_TIMELINE.popAt) / HATCH_TIMELINE.popSeconds);
  const overshoot = 0.9;
  const eased = 1 + (overshoot + 1) * (progress - 1) ** 3 + overshoot * (progress - 1) ** 2;
  return HATCH_TIMELINE.popFrom + (1 - HATCH_TIMELINE.popFrom) * eased;
}

/** Egg opacity under Reduce Motion: a quick fade instead of the whole sequence. */
export function reducedMotionEggOpacity(t: number): number {
  return Math.max(0, 1 - t / HATCH_TIMELINE.reducedFadeSeconds);
}

/** Haptic beats crossed between two frame times: a tick per shake and the crack, then the hatch thump. */
export function hatchHapticsBetween(previousT: number, t: number, reducedMotion = false): Array<YardHapticKind> {
  const crossed = (at: number) => previousT < at && t >= at;
  if (reducedMotion) return crossed(0) ? ['hatchBurst'] : [];
  const beats: Array<YardHapticKind> = [];
  for (const shake of HATCH_TIMELINE.shakes) if (crossed(shake.at)) beats.push('hatchTick');
  if (crossed(HATCH_TIMELINE.crackAt)) beats.push('hatchTick');
  if (crossed(HATCH_TIMELINE.burstAt)) beats.push('hatchBurst');
  return beats;
}
