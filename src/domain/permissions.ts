import type { Wish } from './wishling';

/**
 * Evidence a wish can be checked against. `manual` (a hand check-in) always applies;
 * the rest are inferred from the wish text so the Connect screen asks only for what it needs.
 */
export type EvidenceSource = 'motion' | 'location' | 'photo' | 'manual';

type EvidenceRule = {
  source: Exclude<EvidenceSource, 'manual'>;
  /**
   * Whole-word patterns (regex fragments), matched case-insensitively with a word boundary on
   * both sides, so "gym" matches "the gym" but not "gymnastics", and "park" not "parking".
   * Word lists merged from Carter's prototype (`connections()` in crtr0/web-dev-challenge).
   */
  words: Array<string>;
};

const EVIDENCE_RULES: Array<EvidenceRule> = [
  {
    source: 'motion',
    words: [
      'walk(?:s|ed|ing)?',
      'steps?',
      'run(?:s|ning)?',
      'jog(?:s|ged|ging)?',
      'hik(?:e|es|ed|ing)',
      'stroll(?:s|ed|ing)?',
      'stairs?',
      'exercis(?:e|es|ed|ing)',
      'workouts?',
      'work(?:ing)? out',
      '\\d+\\s?k',
    ],
  },
  {
    source: 'location',
    words: [
      'outside',
      'outdoors?',
      'parks?',
      'trails?',
      'commut(?:e|es|ed|ing)',
      'neighbou?rhood',
      'office',
      'gym',
      'school',
      'beach(?:es)?',
    ],
  },
  {
    source: 'photo',
    words: [
      'photos?',
      'pictures?',
      'cook(?:s|ed|ing)?',
      'meals?',
      'draw(?:s|ing)?',
      'paint(?:s|ed|ing)?',
      'garden(?:s|ing)?',
    ],
  },
];

/** Display order on the Connect screen. */
const SOURCE_ORDER: Array<EvidenceSource> = ['motion', 'location', 'photo', 'manual'];

/** Case-insensitive word-stem match: the stem must start a word ("walk" matches "walking"). */
export function containsStem(text: string, stem: string): boolean {
  return new RegExp(`\\b${stem}`, 'i').test(text);
}

/** Case-insensitive whole-word match of a regex fragment. */
export function containsWord(text: string, word: string): boolean {
  return new RegExp(`\\b(?:${word})\\b`, 'i').test(text);
}

/** Pure keyword rules: which evidence sources this wish needs. Always ends with 'manual'. */
export function evidenceSourcesForWish(wish: Wish): Array<EvidenceSource> {
  const goal = wish.goal.trim();
  const matched = new Set<EvidenceSource>(['manual']);
  for (const rule of EVIDENCE_RULES) {
    if (rule.words.some((word) => containsWord(goal, word))) matched.add(rule.source);
  }
  return SOURCE_ORDER.filter((source) => matched.has(source));
}

/** True when the wish can be fed by the step counter. */
export function wishUsesSteps(wish: Wish): boolean {
  return evidenceSourcesForWish(wish).includes('motion');
}
