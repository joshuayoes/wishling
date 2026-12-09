import { describe, expect, it } from '@jest/globals';

import { DEFAULT_LOOK, lookForWish } from '@/domain/traits';

import { paletteForLook, PIP_BASE_COLORS } from '../entities/pipLookPalette';

describe('paletteForLook', () => {
  it("gives Pip's original colours for no look and for the default look", () => {
    expect(paletteForLook(undefined)).toEqual(PIP_BASE_COLORS);
    expect(paletteForLook(DEFAULT_LOOK)).toEqual(PIP_BASE_COLORS);
  });

  it('keeps the demo wish pixel-identical to default Pip', () => {
    const demo = lookForWish({ intent: 'start', goal: 'walk 10,000 steps a day' });
    expect(paletteForLook(demo)).toEqual(PIP_BASE_COLORS);
  });

  it('recolours the body family by hue and uses the chosen leaf colour', () => {
    const palette = paletteForLook({ bodyHue: 200, leafColor: '#4fae7a' });
    expect(palette.body).not.toBe(PIP_BASE_COLORS.body);
    expect(palette.foot).not.toBe(PIP_BASE_COLORS.foot);
    expect(palette.leaf).toBe(0x4fae7a);
    expect(palette.leafTop).not.toBe(PIP_BASE_COLORS.leafTop);
  });
});
