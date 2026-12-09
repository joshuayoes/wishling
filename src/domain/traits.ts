import { containsStem } from './permissions';
import type { Wish } from './wishling';

/** Cosmetic traits that "grow from the resolution": a species title and an accent colour. */
export type WishlingTraits = {
  speciesTitle: string;
  accentColor: string;
};

type TraitRule = WishlingTraits & {
  /** Word stems matched at a word boundary against the wish goal. */
  stems: Array<string>;
};

const TRAIT_RULES: Array<TraitRule> = [
  { stems: ['walk', 'step', 'run', 'jog', 'hike', 'hiking', 'stroll', 'stair', 'exercis', 'workout'], speciesTitle: 'Trail Sprout', accentColor: '#4F8A3C' },
  { stems: ['read', 'book', 'study', 'learn'], speciesTitle: 'Bookworm Bud', accentColor: '#8A5A3C' },
  { stems: ['water', 'hydrat'], speciesTitle: 'Dewdrop', accentColor: '#3C7A8A' },
  { stems: ['sleep', 'bed', 'nap'], speciesTitle: 'Snooze Seedling', accentColor: '#5B5A8A' },
  { stems: ['cook', 'meal', 'veg', 'fruit'], speciesTitle: 'Garden Nibbler', accentColor: '#A0662E' },
  { stems: ['scroll', 'doomscroll', 'phone', 'screen', 'social'], speciesTitle: 'Unplugged Sprout', accentColor: '#6E7F3A' },
  { stems: ['meditat', 'breath', 'journal', 'calm'], speciesTitle: 'Calm Clover', accentColor: '#4E8A6E' },
  { stems: ['smok', 'vap', 'alcohol', 'sugar', 'snack'], speciesTitle: 'Steadfast Sprout', accentColor: '#8A6E3C' },
];

export const DEFAULT_TRAITS: WishlingTraits = { speciesTitle: 'Wish Sprout', accentColor: '#4F8A3C' };

/** Pure: the first rule whose stem appears in the goal wins; otherwise the default. */
export function traitsForWish(wish: Wish): WishlingTraits {
  const goal = wish.goal.trim();
  const rule = TRAIT_RULES.find((candidate) => candidate.stems.some((stem) => containsStem(goal, stem)));
  return rule ? { speciesTitle: rule.speciesTitle, accentColor: rule.accentColor } : DEFAULT_TRAITS;
}

/**
 * Pip's per-wish look, seeded from the wish text (an idea from Carter's prototype `traits()`).
 * Serializable only, so it can cross the DOM-component bridge as a prop.
 */
export type PipLook = {
  /** Body hue in degrees (0–359). Pip's default peach is 23. */
  bodyHue: number;
  /** Leaf and ear colour, hex. */
  leafColor: string;
  /** Number of freckle spots on the body, 0–3. */
  spotCount: number;
  /** Spot colour, hex. */
  spotColor: string;
  /** Overall scale, 0.9–1.1. */
  sizeScale: number;
  /** Head tilt in degrees, -8 to 8. */
  tilt: number;
};

/** Curated body hues: warm and fruity, all still read as Pip. Index 0 is the default peach. */
const BODY_HUES: Array<number> = [23, 14, 32, 42, 8, 350, 280, 200, 160, 52];
/** Leaf colours. Index 0 is Pip's default leaf green. */
const LEAF_COLORS: Array<string> = ['#80d86e', '#5fbf62', '#a3d65c', '#6fcf97', '#c9d65c', '#8fbf4f', '#4fae7a'];
const SPOT_COLORS: Array<string> = ['#d0895c', '#c46a5a', '#b9895a', '#a86b8f', '#7f9a5a'];
const SPOT_COUNTS: Array<number> = [0, 1, 2, 3];
const SIZE_SCALES: Array<number> = [1, 1.05, 0.95, 1.1, 0.9];
const TILTS: Array<number> = [0, 4, -4, 8, -8];

/** Default look: Pip exactly as Carter drew him. */
export const DEFAULT_LOOK: PipLook = {
  bodyHue: BODY_HUES[0],
  leafColor: LEAF_COLORS[0],
  spotCount: SPOT_COUNTS[0],
  spotColor: SPOT_COLORS[0],
  sizeScale: SIZE_SCALES[0],
  tilt: TILTS[0],
};

/** FNV-1a over the normalized wish text: trimmed, lowercased, whitespace collapsed. */
export function hashWishText(goal: string): number {
  let hash = 2166136261;
  for (const character of goal.trim().toLowerCase().replace(/\s+/g, ' ')) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  }
  return hash >>> 0;
}

/** The demo wish keeps Pip's current look, so each palette is rotated to land it on index 0. */
const DEMO_GOAL = 'walk 10,000 steps a day';
const DEMO_HASH = hashWishText(DEMO_GOAL);

function byteAt(value: number, shift: number): number {
  return (value >>> shift) & 0xff;
}

function pickRotated<Item>(items: Array<Item>, shift: number, hash: number): Item {
  const offset = (items.length - (byteAt(DEMO_HASH, shift) % items.length)) % items.length;
  return items[(byteAt(hash, shift) + offset) % items.length];
}

/** Pure and deterministic: the same wish text always grows the same-looking Pip. */
export function lookForWish(wish: Wish): PipLook {
  const goal = wish.goal.trim();
  if (goal === '') return DEFAULT_LOOK;
  const hash = hashWishText(goal);
  return {
    bodyHue: pickRotated(BODY_HUES, 0, hash),
    leafColor: pickRotated(LEAF_COLORS, 8, hash),
    spotCount: pickRotated(SPOT_COUNTS, 16, hash),
    spotColor: pickRotated(SPOT_COLORS, 20, hash),
    sizeScale: pickRotated(SIZE_SCALES, 24, hash),
    tilt: pickRotated(TILTS, 4, hash),
  };
}
