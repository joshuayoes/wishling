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
  { stems: ['walk', 'step', 'run', 'jog', 'hike', 'hiking', 'stroll'], speciesTitle: 'Trail Sprout', accentColor: '#4F8A3C' },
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
