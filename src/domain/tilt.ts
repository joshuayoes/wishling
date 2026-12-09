/**
 * Device tilt → camera look-around offset (ported from Carter's useDeviceTilt, ae2b878).
 *
 * Pure maths so it can be unit-tested without a phone: the first reading (or the first after
 * `rebaseline`) becomes "neutral", small hand tremor is ignored (deadzone), and the output glides
 * (exponential smoothing). Ranges are tighter than Carter's so the house never leaves the frame.
 */

export type TiltReading = {
  /** Left/right roll, radians (DeviceMotion `rotation.gamma`). */
  gamma: number;
  /** Forward/back pitch, radians (DeviceMotion `rotation.beta`). */
  beta: number;
};

export type TiltOffset = {
  /** Added to the orbit azimuth, radians. Positive = tilt right. */
  azimuth: number;
  /** Added to the orbit polar angle, radians. */
  polar: number;
};

export const TILT_TUNING = {
  /** Ignore movements smaller than this (radians): hand tremor. */
  deadzone: 0.035,
  /** Fraction of the gap closed per reading (Carter's 0.25 at ~30 Hz). */
  smoothing: 0.25,
  azimuthGain: 1.2,
  polarGain: 0.55,
  /** ±0.55 rad (~31°) keeps the cottage in frame from the default yard and Pip views. */
  maxAzimuth: 0.55,
  /** Tilting the phone back lowers the camera a little; forward raises it a little. */
  minPolar: -0.22,
  maxPolar: 0.16,
  /** Offsets are rounded to this before crossing the WebView bridge, so a still phone sends nothing. */
  quantum: 0.004,
} as const;

export const ZERO_TILT: TiltOffset = { azimuth: 0, polar: 0 };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Wrap an angle difference into (-π, π] so crossing ±π doesn't spin the camera. */
export function wrapPi(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/** Deadzone, gain and clamp for one reading relative to the baseline (no smoothing). */
export function rawTiltOffset(reading: TiltReading, baseline: TiltReading): TiltOffset {
  const deltaGamma = wrapPi(reading.gamma - baseline.gamma);
  const deltaBeta = wrapPi(reading.beta - baseline.beta);
  const azimuth =
    Math.abs(deltaGamma) < TILT_TUNING.deadzone
      ? 0
      : clamp(deltaGamma * TILT_TUNING.azimuthGain, -TILT_TUNING.maxAzimuth, TILT_TUNING.maxAzimuth);
  const polar =
    Math.abs(deltaBeta) < TILT_TUNING.deadzone
      ? 0
      : clamp(-deltaBeta * TILT_TUNING.polarGain, TILT_TUNING.minPolar, TILT_TUNING.maxPolar);
  return { azimuth, polar };
}

export function quantizeTilt(offset: TiltOffset): TiltOffset {
  const q = TILT_TUNING.quantum;
  // `+ 0` turns -0 into 0 so equality checks stay simple.
  return { azimuth: Math.round(offset.azimuth / q) * q + 0, polar: Math.round(offset.polar / q) * q + 0 };
}

export type TiltFilter = {
  /** Feed one reading; returns the smoothed offset (zero on the baseline reading). */
  push: (reading: TiltReading) => TiltOffset;
  /** The next reading becomes neutral, and the offset snaps back to zero. */
  rebaseline: () => void;
};

export function createTiltFilter(): TiltFilter {
  let baseline: TiltReading | null = null;
  let smoothed: TiltOffset = { ...ZERO_TILT };
  return {
    push(reading) {
      if (baseline === null) {
        baseline = reading;
        smoothed = { ...ZERO_TILT };
        return { ...smoothed };
      }
      const raw = rawTiltOffset(reading, baseline);
      smoothed = {
        azimuth: smoothed.azimuth + (raw.azimuth - smoothed.azimuth) * TILT_TUNING.smoothing,
        polar: smoothed.polar + (raw.polar - smoothed.polar) * TILT_TUNING.smoothing,
      };
      return { ...smoothed };
    },
    rebaseline() {
      baseline = null;
      smoothed = { ...ZERO_TILT };
    },
  };
}
