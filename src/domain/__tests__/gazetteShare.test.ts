import { describe, expect, it } from '@jest/globals';

import { gazetteShareMessage, SHARE_MESSAGE_MAX_CHARS, shareCardExcerpt } from '../gazetteShare';

describe('gazetteShareMessage', () => {
  const pip = { name: 'Pip', speciesTitle: 'Trail Sprout', daysLived: 3, wishText: 'walk 10,000 steps a day' };

  it('names the pet, species, days lived and the wish', () => {
    expect(gazetteShareMessage(pip)).toBe(
      'RIP Pip the Trail Sprout (3 days). Hatched from my wish to "walk 10,000 steps a day". The Backyard Gazette has the full story 🪦🌱 #Wishling'
    );
  });

  it('uses the singular for one day', () => {
    expect(gazetteShareMessage({ ...pip, daysLived: 1 })).toContain('(1 day)');
  });

  it("trims an over-long wish to stay within X's limit", () => {
    const message = gazetteShareMessage({ ...pip, wishText: 'stop scrolling '.repeat(40) });
    expect(message.length).toBeLessThanOrEqual(SHARE_MESSAGE_MAX_CHARS);
    expect(message).toContain('…"');
    expect(message).toMatch(/#Wishling$/);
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
