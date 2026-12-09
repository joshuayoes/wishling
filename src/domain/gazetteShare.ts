import type { ObituaryFacts } from './obituary';

function plural(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

/** The caption that travels with the shared Gazette image. */
export function gazetteShareMessage(facts: Pick<ObituaryFacts, 'name' | 'speciesTitle' | 'daysLived'>): string {
  return `${facts.name} the ${facts.speciesTitle} lived ${plural(facts.daysLived, 'day')}. Read the Backyard Gazette 🌱`;
}

/**
 * The obituary trimmed to fit a share card: whole sentences, at most `maxSentences`, and never
 * more than `maxChars` (a single over-long sentence is cut at a word and given an ellipsis).
 */
export function shareCardExcerpt(text: string, maxSentences = 3, maxChars = 240): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length === 0) return '';
  const sentences = clean.match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g) ?? [clean];
  let excerpt = '';
  for (const raw of sentences.slice(0, maxSentences)) {
    const sentence = raw.trim();
    const next = excerpt ? `${excerpt} ${sentence}` : sentence;
    if (next.length > maxChars) break;
    excerpt = next;
  }
  if (excerpt) return excerpt;
  const cut = clean.slice(0, maxChars - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxChars / 2 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\s]+$/, '')}…`;
}
