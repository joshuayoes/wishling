import { describe, expect, it } from '@jest/globals';

import {
  crackProgress,
  HATCH_TIMELINE,
  hatchHapticsBetween,
  hatchShake,
  pipArrivalScale,
  reducedMotionEggOpacity,
} from '../hatchTimeline';

describe('hatch timeline', () => {
  it('runs about 2.5–3 seconds', () => {
    expect(HATCH_TIMELINE.doneAt).toBeGreaterThanOrEqual(2.5);
    expect(HATCH_TIMELINE.doneAt).toBeLessThanOrEqual(3);
  });

  it('shakes harder each time, then stops once the shell bursts', () => {
    const peak = (start: number) =>
      Math.max(...Array.from({ length: 30 }, (_, index) => Math.abs(hatchShake(start + index * 0.01))));
    const peaks = HATCH_TIMELINE.shakes.map((shake) => peak(shake.at));
    expect(peaks[0]).toBeLessThan(peaks[1]);
    expect(peaks[1]).toBeLessThan(peaks[2]);
    expect(hatchShake(HATCH_TIMELINE.burstAt + 0.1)).toBe(0);
  });

  it('cracks between the shakes and the burst', () => {
    expect(crackProgress(HATCH_TIMELINE.crackAt - 0.01)).toBe(0);
    expect(crackProgress(HATCH_TIMELINE.burstAt)).toBe(1);
  });

  it('keeps Pip hidden until the pop, then grows from 0.6 with one small settle to exactly 1', () => {
    expect(pipArrivalScale(HATCH_TIMELINE.popAt - 0.01)).toBe(0);
    expect(pipArrivalScale(HATCH_TIMELINE.popAt)).toBeCloseTo(0.6, 5);
    const samples = Array.from({ length: 66 }, (_, index) => pipArrivalScale(HATCH_TIMELINE.popAt + index * 0.01));
    const peak = Math.max(...samples);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.04);
    // No wobble: once it starts coming back down it never rises again.
    const peakIndex = samples.indexOf(peak);
    for (let index = peakIndex + 1; index < samples.length; index++) expect(samples[index]).toBeLessThanOrEqual(samples[index - 1]);
    expect(pipArrivalScale(HATCH_TIMELINE.popAt + HATCH_TIMELINE.popSeconds)).toBe(1);
  });

  it('ticks on each shake and the crack, and thumps on the burst', () => {
    const beats = [];
    for (let frame = 0; frame < 200; frame++) beats.push(...hatchHapticsBetween((frame - 1) / 60, frame / 60));
    expect(beats).toEqual(['hatchTick', 'hatchTick', 'hatchTick', 'hatchTick', 'hatchBurst']);
  });

  it('under Reduce Motion: Pip is there at once, the egg fades, and only the thump plays', () => {
    expect(pipArrivalScale(0, true)).toBe(1);
    expect(reducedMotionEggOpacity(0)).toBe(1);
    expect(reducedMotionEggOpacity(HATCH_TIMELINE.reducedFadeSeconds)).toBe(0);
    expect(hatchHapticsBetween(-1, 0, true)).toEqual(['hatchBurst']);
    expect(hatchHapticsBetween(0, 1, true)).toEqual([]);
  });
});
