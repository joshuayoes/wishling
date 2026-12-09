/**
 * Live step detection from raw accelerometer samples (~50 Hz), for instant per-step feedback.
 * iOS's pedometer only reports every few seconds; this counts each footfall as it lands, and the
 * pedometer later corrects the total (see `reconcileLiveSteps`).
 *
 * Pipeline per sample:
 * 1. magnitude of (x, y, z) in g, so phone orientation doesn't matter;
 * 2. subtract a slow moving average (gravity, ~1 g);
 * 3. low-pass the remainder to smooth sensor jitter;
 * 4. a step is a local peak above an adaptive threshold (a fraction of recent peak heights),
 *    at least `refractoryMs` after the previous one, after the signal has dipped back down;
 * 5. huge raw spikes (a shake) break the chain and mute peaks for a second, and an isolated peak doesn't count: steps only count
 *    once two land within `chainGapMs` of each other.
 */

export type AccelerometerSample = {
  /** Acceleration in g. */
  x: number;
  y: number;
  z: number;
  /** Sample time in milliseconds (any monotonic clock). */
  t: number;
};

export type StepDetectorOptions = {
  /** Minimum gap between two steps. Brisk walking is ~2.2 steps/s. */
  refractoryMs: number;
  /** Steps further apart than this break the chain; the next one starts a new chain. */
  chainGapMs: number;
  /** Floor for the peak threshold, in g above gravity. Below this is handling noise. */
  minThresholdG: number;
  /** Threshold as a fraction of the recent average peak height. */
  thresholdFraction: number;
  /** Raw spikes above this (in g above gravity) are shakes or bumps, not steps. */
  maxStepPeakG: number;
};

export const DEFAULT_STEP_DETECTOR_OPTIONS: StepDetectorOptions = {
  refractoryMs: 300,
  chainGapMs: 2000,
  minThresholdG: 0.07,
  thresholdFraction: 0.45,
  maxStepPeakG: 2.0,
};

/** Smoothing factors for ~50 Hz input. */
const GRAVITY_ALPHA = 0.02; // ~1 s time constant
const LOW_PASS_ALPHA = 0.35; // keeps the 1.5–3 Hz walking band, drops jitter
const PEAK_AVERAGE_ALPHA = 0.25;
const INITIAL_PEAK_G = 0.2;
/** After a peak, the signal must fall below this fraction of the threshold before another. */
const REARM_FRACTION = 0.2;
/** After a shake, ignore peaks this long (the phone is still settling). */
const SHAKE_COOLDOWN_MS = 1000;

export type StepDetector = {
  /** Feeds one sample; returns how many steps were confirmed by it (0, 1 or 2). */
  push: (sample: AccelerometerSample) => number;
  /** Total confirmed steps so far. */
  readonly total: number;
  reset: () => void;
};

export function createStepDetector(options: Partial<StepDetectorOptions> = {}): StepDetector {
  const config = { ...DEFAULT_STEP_DETECTOR_OPTIONS, ...options };

  let gravity: number | null = null;
  let smooth = 0;
  let previous = 0;
  let beforePrevious = 0;
  let previousT = 0;
  let averagePeak = INITIAL_PEAK_G;
  let armed = true;
  let lastStepT = -Infinity;
  /** A candidate step waiting for a partner before it counts. */
  let pendingT: number | null = null;
  /** Time of the last confirmed step, while a chain is running. */
  let chainT: number | null = null;
  let total = 0;
  let samples = 0;
  let shakeUntil = -Infinity;

  const reset = () => {
    gravity = null;
    smooth = 0;
    previous = 0;
    beforePrevious = 0;
    previousT = 0;
    averagePeak = INITIAL_PEAK_G;
    armed = true;
    lastStepT = -Infinity;
    pendingT = null;
    chainT = null;
    total = 0;
    samples = 0;
    shakeUntil = -Infinity;
  };

  const threshold = () => Math.max(config.minThresholdG, averagePeak * config.thresholdFraction);

  /** A peak at time `t` passed every check; decide whether it confirms steps. */
  const onCandidate = (t: number): number => {
    lastStepT = t;
    if (chainT !== null && t - chainT <= config.chainGapMs) {
      chainT = t;
      return 1;
    }
    if (pendingT !== null && t - pendingT <= config.chainGapMs) {
      // Two footfalls close together: it's a walk, so the first one counts too.
      pendingT = null;
      chainT = t;
      return 2;
    }
    chainT = null;
    pendingT = t;
    return 0;
  };

  const push = (sample: AccelerometerSample): number => {
    const magnitude = Math.sqrt(sample.x * sample.x + sample.y * sample.y + sample.z * sample.z);
    if (!Number.isFinite(magnitude)) return 0;
    samples += 1;
    gravity = gravity === null ? magnitude : gravity + GRAVITY_ALPHA * (magnitude - gravity);
    const dynamic = magnitude - gravity;
    smooth = smooth + LOW_PASS_ALPHA * (dynamic - smooth);

    let confirmed = 0;
    // Shakes are judged on the raw signal: the low-pass would shrink them to step size.
    if (Math.abs(dynamic) > config.maxStepPeakG) {
      shakeUntil = sample.t + SHAKE_COOLDOWN_MS;
      pendingT = null;
      chainT = null;
    }
    const level = threshold();
    // `previous` is a local maximum: it rose to it and is now falling.
    const isPeak = samples > 3 && previous > beforePrevious && previous >= smooth;
    if (isPeak && armed && previous > level) {
      armed = false;
      if (previousT < shakeUntil) {
        // Settling after a shake or a bump: not a step.
      } else if (previousT - lastStepT >= config.refractoryMs) {
        averagePeak += PEAK_AVERAGE_ALPHA * (previous - averagePeak);
        confirmed = onCandidate(previousT);
      }
    }
    if (!armed && smooth < level * REARM_FRACTION) armed = true;

    beforePrevious = previous;
    previous = smooth;
    previousT = sample.t;
    total += confirmed;
    return confirmed;
  };

  return {
    push,
    get total() {
      return total;
    },
    reset,
  };
}

/**
 * The live count shown on screen: the higher of the instant accelerometer count and the
 * pedometer (which is batched but authoritative), and never lower than what was already shown.
 */
export function reconcileLiveSteps(shown: number, accelerometerSteps: number, pedometerSteps: number): number {
  return Math.max(shown, accelerometerSteps, pedometerSteps);
}
