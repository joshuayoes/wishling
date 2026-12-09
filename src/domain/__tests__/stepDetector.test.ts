import { describe, expect, it } from '@jest/globals';

import { type AccelerometerSample, createStepDetector, reconcileLiveSteps } from '../stepDetector';

const RATE_HZ = 50;
const DT_MS = 1000 / RATE_HZ;

/** Deterministic noise so the tests never flake. */
function makeNoise(seed: number) {
  let state = seed;
  return (amplitude: number) => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return (state / 4294967296 - 0.5) * 2 * amplitude;
  };
}

type SignalOptions = {
  seconds: number;
  /** Footfalls per second. */
  stepHz: number;
  /** Vertical bounce per footfall, in g. */
  amplitudeG: number;
  noiseG?: number;
  /** Phone held flat (gravity on z) or in a pocket (gravity mostly on y). */
  orientation?: 'flat' | 'pocket';
  startMs?: number;
};

/** A walking-like signal: a sharp heel-strike bump per footfall on top of gravity. */
function walkingSignal({ seconds, stepHz, amplitudeG, noiseG = 0.02, orientation = 'flat', startMs = 0 }: SignalOptions) {
  const noise = makeNoise(42);
  const samples: Array<AccelerometerSample> = [];
  for (let i = 0; i < seconds * RATE_HZ; i += 1) {
    const t = startMs + i * DT_MS;
    const phase = ((t / 1000) * stepHz) % 1;
    // Footfall bump (sharp rise, slower fall) plus a little sway at half the step rate.
    const bump = phase < 0.35 ? Math.sin((phase / 0.35) * Math.PI) : 0;
    const vertical = 1 + amplitudeG * (bump - 0.3) + noise(noiseG);
    const sway = 0.05 * Math.sin((t / 1000) * Math.PI * stepHz) + noise(noiseG);
    samples.push(
      orientation === 'flat'
        ? { x: sway, y: noise(noiseG), z: vertical, t }
        : { x: sway, y: vertical * 0.94, z: vertical * 0.34, t }
    );
  }
  return samples;
}

function idleSignal(seconds: number, startMs = 0) {
  const noise = makeNoise(7);
  const samples: Array<AccelerometerSample> = [];
  for (let i = 0; i < seconds * RATE_HZ; i += 1) {
    samples.push({ x: noise(0.01), y: noise(0.01), z: 1 + noise(0.012), t: startMs + i * DT_MS });
  }
  return samples;
}

function countSteps(samples: Array<AccelerometerSample>) {
  const detector = createStepDetector();
  for (const sample of samples) detector.push(sample);
  return detector.total;
}

describe('createStepDetector', () => {
  it('counts a normal walk (~2 steps/s) within a step or two', () => {
    // 10 s at 1.9 Hz = 19 footfalls.
    const steps = countSteps(walkingSignal({ seconds: 10, stepHz: 1.9, amplitudeG: 0.45 }));
    expect(steps).toBeGreaterThanOrEqual(17);
    expect(steps).toBeLessThanOrEqual(20);
  });

  it('counts a walk with the phone in a pocket (gravity on another axis)', () => {
    const steps = countSteps(walkingSignal({ seconds: 10, stepHz: 1.8, amplitudeG: 0.5, orientation: 'pocket' }));
    expect(steps).toBeGreaterThanOrEqual(16);
    expect(steps).toBeLessThanOrEqual(19);
  });

  it('counts gentle walking in place', () => {
    // 8 s at 1.6 Hz ≈ 13 footfalls, with a much softer bounce.
    const steps = countSteps(walkingSignal({ seconds: 8, stepHz: 1.6, amplitudeG: 0.18 }));
    expect(steps).toBeGreaterThanOrEqual(11);
    expect(steps).toBeLessThanOrEqual(13);
  });

  it('ignores a phone resting on a table', () => {
    expect(countSteps(idleSignal(20))).toBe(0);
  });

  it('ignores a hard shake', () => {
    const samples: Array<AccelerometerSample> = [];
    for (let i = 0; i < 3 * RATE_HZ; i += 1) {
      const t = i * DT_MS;
      const shake = 2.5 * Math.sin((t / 1000) * 2 * Math.PI * 6);
      samples.push({ x: shake, y: 0.5 * shake, z: 1 + shake, t });
    }
    expect(countSteps(samples)).toBe(0);
  });

  it('ignores a single isolated bump (picking the phone up)', () => {
    const samples = idleSignal(3);
    const bumpStart = 50;
    for (let i = 0; i < 10; i += 1) {
      samples[bumpStart + i] = { ...samples[bumpStart + i], z: 1 + 0.6 * Math.sin((i / 10) * Math.PI) };
    }
    expect(countSteps(samples)).toBe(0);
  });

  it('starts counting from the very first footfall once a second one follows', () => {
    const detector = createStepDetector();
    const confirmations: Array<number> = [];
    for (const sample of walkingSignal({ seconds: 2, stepHz: 2, amplitudeG: 0.45 })) {
      const confirmed = detector.push(sample);
      if (confirmed > 0) confirmations.push(confirmed);
    }
    expect(confirmations[0]).toBe(2);
    expect(detector.total).toBeGreaterThanOrEqual(3);
  });

  it('resets to zero', () => {
    const detector = createStepDetector();
    for (const sample of walkingSignal({ seconds: 4, stepHz: 2, amplitudeG: 0.45 })) detector.push(sample);
    expect(detector.total).toBeGreaterThan(0);
    detector.reset();
    expect(detector.total).toBe(0);
  });
});

describe('reconcileLiveSteps', () => {
  it('takes the higher of the two sources', () => {
    expect(reconcileLiveSteps(0, 12, 9)).toBe(12);
    expect(reconcileLiveSteps(12, 12, 20)).toBe(20);
  });

  it('never goes backwards', () => {
    expect(reconcileLiveSteps(30, 25, 28)).toBe(30);
  });
});
