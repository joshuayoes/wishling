import type { ObituaryFacts } from './obituary';

function plural(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

/** X's post limit; the caption must fit with room to spare for the attached image. */
export const SHARE_MESSAGE_MAX_CHARS = 280;

/**
 * The post text that travels with the shared Gazette image (used by X, Messages, Threads…;
 * apps like Instagram ignore it). Short, first-person, and always under X's limit: an over-long
 * wish is trimmed with an ellipsis rather than pushing the post over.
 */
export function gazetteShareMessage(facts: Pick<ObituaryFacts, 'name' | 'speciesTitle' | 'daysLived' | 'wishText'>): string {
  const build = (wish: string) =>
    `RIP ${facts.name} the ${facts.speciesTitle} (${plural(facts.daysLived, 'day')}). ` +
    `Hatched from my wish to "${wish}". The Backyard Gazette has the full story 🪦🌱 #Wishling`;
  const wish = facts.wishText.replace(/\s+/g, ' ').trim();
  const full = build(wish);
  if (full.length <= SHARE_MESSAGE_MAX_CHARS) return full;
  const room = Math.max(0, wish.length - (full.length - SHARE_MESSAGE_MAX_CHARS) - 1);
  return build(`${wish.slice(0, room).trimEnd()}…`);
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
