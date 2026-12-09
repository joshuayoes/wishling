import { describe, expect, it } from '@jest/globals';

import { createTiltFilter, quantizeTilt, rawTiltOffset, TILT_TUNING, wrapPi } from '../tilt';

const BASE = { gamma: 0.1, beta: 0.9 };

describe('rawTiltOffset', () => {
  it('ignores hand tremor inside the deadzone', () => {
    expect(rawTiltOffset({ gamma: BASE.gamma + 0.03, beta: BASE.beta - 0.03 }, BASE)).toEqual({
      azimuth: 0,
      polar: 0,
    });
  });

  it('pans with roll and pitch outside the deadzone', () => {
    const offset = rawTiltOffset({ gamma: BASE.gamma + 0.2, beta: BASE.beta + 0.1 }, BASE);
    expect(offset.azimuth).toBeCloseTo(0.2 * TILT_TUNING.azimuthGain);
    expect(offset.polar).toBeCloseTo(-0.1 * TILT_TUNING.polarGain);
  });

  it('clamps so the house stays in frame', () => {
    const far = rawTiltOffset({ gamma: BASE.gamma + 1.5, beta: BASE.beta - 1.5 }, BASE);
    expect(far.azimuth).toBe(TILT_TUNING.maxAzimuth);
    expect(far.polar).toBe(TILT_TUNING.maxPolar);
    const other = rawTiltOffset({ gamma: BASE.gamma - 1.5, beta: BASE.beta + 1.5 }, BASE);
    expect(other.azimuth).toBe(-TILT_TUNING.maxAzimuth);
    expect(other.polar).toBe(TILT_TUNING.minPolar);
  });

  it('wraps across ±π instead of spinning', () => {
    const offset = rawTiltOffset({ gamma: -Math.PI + 0.05, beta: 0 }, { gamma: Math.PI - 0.05, beta: 0 });
    expect(offset.azimuth).toBeCloseTo(0.1 * TILT_TUNING.azimuthGain);
    expect(wrapPi(3 * Math.PI)).toBeCloseTo(Math.PI);
  });
});

describe('createTiltFilter', () => {
  it('uses the first reading as neutral', () => {
    const filter = createTiltFilter();
    expect(filter.push({ gamma: 1.2, beta: -0.4 })).toEqual({ azimuth: 0, polar: 0 });
    expect(filter.push({ gamma: 1.2, beta: -0.4 })).toEqual({ azimuth: 0, polar: 0 });
  });

  it('glides toward the target instead of jumping', () => {
    const filter = createTiltFilter();
    filter.push(BASE);
    const held = { gamma: BASE.gamma + 0.3, beta: BASE.beta };
    const first = filter.push(held).azimuth;
    const target = 0.3 * TILT_TUNING.azimuthGain;
    expect(first).toBeCloseTo(target * TILT_TUNING.smoothing);
    let last = first;
    for (let i = 0; i < 40; i++) last = filter.push(held).azimuth;
    expect(last).toBeCloseTo(target, 3);
  });

  it('does not drift while the phone is held still', () => {
    const filter = createTiltFilter();
    filter.push(BASE);
    let offset = { azimuth: 0, polar: 0 };
    for (let i = 0; i < 300; i++) {
      // ±0.02 rad jitter, inside the deadzone.
      const jitter = (i % 2 === 0 ? 1 : -1) * 0.02;
      offset = filter.push({ gamma: BASE.gamma + jitter, beta: BASE.beta - jitter });
    }
    expect(offset).toEqual({ azimuth: 0, polar: 0 });
  });

  it('rebaseline makes the current pose neutral again', () => {
    const filter = createTiltFilter();
    filter.push(BASE);
    for (let i = 0; i < 20; i++) filter.push({ gamma: BASE.gamma + 0.4, beta: BASE.beta });
    filter.rebaseline();
    expect(filter.push({ gamma: BASE.gamma + 0.4, beta: BASE.beta })).toEqual({ azimuth: 0, polar: 0 });
    expect(filter.push({ gamma: BASE.gamma + 0.4, beta: BASE.beta })).toEqual({ azimuth: 0, polar: 0 });
  });
});

describe('quantizeTilt', () => {
  it('rounds to the bridge quantum and normalises -0', () => {
    expect(quantizeTilt({ azimuth: 0.0061, polar: -0.0001 })).toEqual({ azimuth: 0.008, polar: 0 });
    expect(Object.is(quantizeTilt({ azimuth: -0.001, polar: 0 }).azimuth, 0)).toBe(true);
  });
});
