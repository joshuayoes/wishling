import type { Wish } from './wishling';

/**
 * Evidence a wish can be checked against. `manual` (a hand check-in) always applies;
 * the rest are inferred from the wish text so the Connect screen asks only for what it needs.
 */
export type EvidenceSource = 'motion' | 'location' | 'photo' | 'manual';

type EvidenceRule = {
  source: Exclude<EvidenceSource, 'manual'>;
  /** Word stems matched at a word boundary: "walk" matches "walking" and "walks". */
  stems: Array<string>;
};

const EVIDENCE_RULES: Array<EvidenceRule> = [
  { source: 'motion', stems: ['walk', 'step', 'run', 'jog', 'hike', 'hiking', 'stroll'] },
  { source: 'location', stems: ['park', 'gym', 'outside', 'outdoor', 'trail', 'beach'] },
  { source: 'photo', stems: ['photo', 'picture', 'cook', 'meal', 'draw', 'paint', 'garden'] },
];

/** Display order on the Connect screen. */
const SOURCE_ORDER: Array<EvidenceSource> = ['motion', 'location', 'photo', 'manual'];

/** Case-insensitive word-stem match: the stem must start a word. */
export function containsStem(text: string, stem: string): boolean {
  return new RegExp(`\\b${stem}`, 'i').test(text);
}

/** Pure keyword rules: which evidence sources this wish needs. Always ends with 'manual'. */
export function evidenceSourcesForWish(wish: Wish): Array<EvidenceSource> {
  const goal = wish.goal.trim();
  const matched = new Set<EvidenceSource>(['manual']);
  for (const rule of EVIDENCE_RULES) {
    if (rule.stems.some((stem) => containsStem(goal, stem))) matched.add(rule.source);
  }
  return SOURCE_ORDER.filter((source) => matched.has(source));
}

/** True when the wish can be fed by the step counter. */
export function wishUsesSteps(wish: Wish): boolean {
  return evidenceSourcesForWish(wish).includes('motion');
}
