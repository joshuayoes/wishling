import { describe, expect, it } from '@jest/globals';

import { gazetteShareMessage, shareCardExcerpt } from '../gazetteShare';

describe('gazetteShareMessage', () => {
  it('names the pet, species and days lived', () => {
    expect(gazetteShareMessage({ name: 'Pip', speciesTitle: 'Trail Sprout', daysLived: 3 })).toBe(
      'Pip the Trail Sprout lived 3 days. Read the Backyard Gazette 🌱'
    );
  });

  it('uses the singular for one day', () => {
    expect(gazetteShareMessage({ name: 'Clover', speciesTitle: 'Wishling', daysLived: 1 })).toContain('lived 1 day.');
  });
});

describe('shareCardExcerpt', () => {
  const obituary =
    'Pip hatched on a sunny Tuesday. Pip took exactly one walk. Pip was survived by a tire swing. Services will be held by the apple tree.';

  it('keeps at most three whole sentences', () => {
    expect(shareCardExcerpt(obituary)).toBe(
      'Pip hatched on a sunny Tuesday. Pip took exactly one walk. Pip was survived by a tire swing.'
    );
  });

  it('stops before a sentence that would overflow the limit', () => {
    expect(shareCardExcerpt(obituary, 3, 60)).toBe('Pip hatched on a sunny Tuesday. Pip took exactly one walk.');
  });

  it('cuts one over-long sentence at a word with an ellipsis', () => {
    const long = `Pip ${'really '.repeat(60)}loved the yard.`;
    const excerpt = shareCardExcerpt(long, 3, 80);
    expect(excerpt.length).toBeLessThanOrEqual(80);
    expect(excerpt.endsWith('…')).toBe(true);
    expect(excerpt).not.toMatch(/\s…$/);
  });

  it('collapses whitespace and handles text without a final stop', () => {
    expect(shareCardExcerpt('  Pip   napped\n a lot  ')).toBe('Pip napped a lot');
    expect(shareCardExcerpt('')).toBe('');
  });

  it('keeps closing quotes with their sentence', () => {
    expect(shareCardExcerpt('He said “tomorrow.” Then he napped.', 1)).toBe('He said “tomorrow.”');
  });
});
