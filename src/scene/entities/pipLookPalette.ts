import { DEFAULT_LOOK, type PipLook } from '@/domain/traits';

/**
 * Turns a per-wish `PipLook` into the hex colours PipEntity bakes into its vertex colours.
 * The default look returns Carter's original hexes untouched, so the demo Pip is pixel-identical.
 * Decay still works: it multiplies the material colour toward a sick grey, on top of these.
 */

/** Pip's original colours, as drawn in PipEntity. */
export const PIP_BASE_COLORS = {
  body: 0xeaa97c,
  bodyTop: 0xf7c9a2,
  bodyBottom: 0xd0895c,
  leaf: 0x80d86e,
  leafTop: 0xb0f095,
  leafBottom: 0x56ad4c,
  foot: 0xd89367,
  arm: 0xe8a577,
} as const;

export type PipPalette = { -readonly [K in keyof typeof PIP_BASE_COLORS]: number };

type Hsl = [number, number, number];

function hexToHsl(hex: number): Hsl {
  const r = ((hex >> 16) & 0xff) / 255;
  const g = ((hex >> 8) & 0xff) / 255;
  const b = (hex & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToHex([h, s, l]: Hsl): number {
  const hueToChannel = (p: number, q: number, t: number) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  let r = l;
  let g = l;
  let b = l;
  if (s !== 0) {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hueToChannel(p, q, h + 1 / 3);
    g = hueToChannel(p, q, h);
    b = hueToChannel(p, q, h - 1 / 3);
  }
  const to8 = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  return (to8(r) << 16) | (to8(g) << 8) | to8(b);
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const wrap01 = (v: number) => ((v % 1) + 1) % 1;

/** Moves a colour by an HSL offset, keeping its light/dark relationship to its siblings. */
function shift(hex: number, [dh, ds, dl]: Hsl): number {
  if (dh === 0 && ds === 0 && dl === 0) return hex;
  const [h, s, l] = hexToHsl(hex);
  return hslToHex([wrap01(h + dh), clamp01(s + ds), clamp01(l + dl)]);
}

export function parseHex(color: string): number {
  return parseInt(color.replace('#', ''), 16);
}

/** Colours for this look. Missing fields, or the default look, give Pip's original colours exactly. */
export function paletteForLook(look: Partial<Pick<PipLook, 'bodyHue' | 'leafColor'>> | undefined): PipPalette {
  const bodyHue = look?.bodyHue ?? DEFAULT_LOOK.bodyHue;
  const leafColor = look?.leafColor ?? DEFAULT_LOOK.leafColor;
  const base = PIP_BASE_COLORS;

  // Body family (body, tints, feet, arms) rotates by the hue difference from default peach
  const bodyShift: Hsl = [(bodyHue - DEFAULT_LOOK.bodyHue) / 360, 0, 0];

  // Leaf family moves by the HSL difference between the chosen leaf and the default leaf
  const leafTarget = parseHex(leafColor);
  const leafShift: Hsl =
    leafTarget === base.leaf
      ? [0, 0, 0]
      : (() => {
          const [th, ts, tl] = hexToHsl(leafTarget);
          const [bh, bs, bl] = hexToHsl(base.leaf);
          return [th - bh, ts - bs, tl - bl];
        })();

  return {
    body: shift(base.body, bodyShift),
    bodyTop: shift(base.bodyTop, bodyShift),
    bodyBottom: shift(base.bodyBottom, bodyShift),
    leaf: leafShift[0] === 0 && leafShift[1] === 0 && leafShift[2] === 0 ? base.leaf : leafTarget,
    leafTop: shift(base.leafTop, leafShift),
    leafBottom: shift(base.leafBottom, leafShift),
    foot: shift(base.foot, bodyShift),
    arm: shift(base.arm, bodyShift),
  };
}

/**
 * Where freckles sit on the body, as directions from its centre (kept off the face).
 * The first `spotCount` are used.
 */
export const SPOT_DIRECTIONS: ReadonlyArray<readonly [number, number, number]> = [
  [-0.72, 0.5, 0.12],
  [0.78, 0.22, 0.02],
  [0.18, 0.86, 0.1],
];
