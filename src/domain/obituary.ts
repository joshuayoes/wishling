import { describeWish } from './wish';
import type { ClassifiedDay, Wishling, WishlingVitals } from './wishling';

/** The few vitals an obituary needs, frozen at the moment of death. */
export type ObituaryVitals = Pick<WishlingVitals, 'timesFed' | 'longestStreakDays' | 'ageDays'>;

/** Everything printed about the deceased. Pure data: the template and the on-device prompt both read it. */
export type ObituaryFacts = {
  name: string;
  speciesTitle: string;
  /** "walk 10,000 steps a day" / "stop doomscrolling" */
  wishText: string;
  bornAt: number;
  diedAt: number;
  daysLived: number;
  daysKept: number;
  daysBroken: number;
  bestStreakDays: number;
  causeOfDeath: string;
};

export type TemplateObituary = {
  headline: string;
  body: Array<string>;
  survivedBy: string;
  service: string;
};

type ObituaryFactsInput = {
  wishling: Wishling;
  vitals: ObituaryVitals;
  days: Array<ClassifiedDay>;
  diedAt: number;
  speciesTitle?: string;
};

const FALLBACK_SPECIES_TITLE = 'Wishling';

type CauseRule = { pattern: RegExp; cause: string };

const START_CAUSES: Array<CauseRule> = [
  { pattern: /\b(walk|steps?|run|jog|hike)\b/i, cause: 'a sedentary week' },
  { pattern: /\b(sleep|bed)\b/i, cause: 'chronic late nights' },
  { pattern: /\b(read|book)/i, cause: 'an unopened stack of books' },
  { pattern: /\b(water|hydrat)/i, cause: 'severe dehydration' },
  { pattern: /\b(meditat|journal)/i, cause: 'an unexamined life' },
  { pattern: /\b(gym|lift|workout|exercise|yoga)\b/i, cause: 'a gym membership used purely decoratively' },
];

const STOP_CAUSES: Array<CauseRule> = [
  { pattern: /(scroll|phone|tiktok|instagram|social)/i, cause: 'one scroll too many' },
  { pattern: /(snack|sugar|soda|candy)/i, cause: 'a suspicious number of snacks' },
  { pattern: /(smok|vap)/i, cause: 'one last puff' },
  { pattern: /(drink|beer|wine)/i, cause: 'a regrettable happy hour' },
];

/** Cause of death, phrased from the wish it lived on. */
export function causeOfDeathFor(wishling: Pick<Wishling, 'wish'>): string {
  const rules = wishling.wish.intent === 'stop' ? STOP_CAUSES : START_CAUSES;
  const match = rules.find((rule) => rule.pattern.test(wishling.wish.goal));
  if (match) return match.cause;
  return wishling.wish.intent === 'stop' ? 'one too many slips' : 'a long run of "tomorrow, for sure"';
}

export function buildObituaryFacts({ wishling, vitals, days, diedAt, speciesTitle }: ObituaryFactsInput): ObituaryFacts {
  return {
    name: wishling.name.trim() || 'Pip',
    speciesTitle: speciesTitle?.trim() || FALLBACK_SPECIES_TITLE,
    wishText: describeWish(wishling.wish),
    bornAt: wishling.createdAt,
    diedAt,
    daysLived: Math.max(1, Math.round(vitals.ageDays)),
    daysKept: days.filter((day) => day.outcome === 'fulfilled').length,
    daysBroken: days.filter((day) => day.outcome === 'violated').length,
    bestStreakDays: vitals.longestStreakDays,
    causeOfDeath: causeOfDeathFor(wishling),
  };
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** "It was kept 4 times" / "It was never kept, not even once" */
function keptPhrase(daysKept: number): string {
  return daysKept === 0 ? 'It was never kept, not even once' : `It was kept ${plural(daysKept, 'time')}`;
}

/** "a personal best streak of 3 days" / "no streak to speak of" */
function streakPhrase(bestStreakDays: number): string {
  return bestStreakDays === 0 ? 'no streak to speak of' : `a personal best streak of ${plural(bestStreakDays, 'day')}`;
}

/** Stable small hash so the same pet always gets the same template (no flicker between renders). */
export function nameHash(name: string): number {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return hash;
}

const SURVIVED_BY: Array<(name: string) => string> = [
  (name) => `${name} is survived by a tire swing and the squirrel they spent their entire career investigating.`,
  (name) => `${name} is survived by the apple tree, which says it saw this coming.`,
  (name) => `${name} is survived by a watering can, a red ball, and a squirrel who has declined to comment.`,
  (name) => `${name} is survived by the tire swing, still swinging slightly, out of respect.`,
];

const SERVICES: Array<string> = [
  'A brief service will be held by the apple tree at dusk. The watering can will say a few words.',
  'Services will be held at the tire swing. The squirrel has asked to speak and will not be allowed to.',
  'Visitation is at the garden gate. In lieu of flowers, please water the actual flowers.',
];

const TEMPLATES: Array<(facts: ObituaryFacts) => Omit<TemplateObituary, 'survivedBy' | 'service'>> = [
  (facts) => ({
    headline: `Local ${facts.speciesTitle} ${facts.name} dies of ${facts.causeOfDeath}`,
    body: [
      `${facts.name}, a ${facts.speciesTitle} of the fenced backyard, passed away after ${plural(facts.daysLived, 'day')} of life and ${facts.causeOfDeath}.`,
      `Friends remember ${facts.name} for one simple wish: to ${facts.wishText}. ${keptPhrase(facts.daysKept)}, with ${streakPhrase(facts.bestStreakDays)}.`,
      `Neighbors describe the final week as "quiet," "mostly lying down," and "honestly, avoidable."`,
    ],
  }),
  (facts) => ({
    headline: `${facts.name}, ${plural(facts.daysLived, 'day')} old, gone too soon`,
    body: [
      `The Backyard Gazette regrets to report the passing of ${facts.name}, a beloved ${facts.speciesTitle}.`,
      `${facts.name} was hatched from a single wish, to ${facts.wishText}, and was fed by it ${facts.daysKept === 0 ? 'exactly never' : plural(facts.daysKept, 'time')} before ${facts.causeOfDeath} set in.`,
      `${facts.name} leaves behind ${streakPhrase(facts.bestStreakDays).replace('a personal best', 'a best')} and a yard that feels noticeably larger.`,
    ],
  }),
  (facts) => ({
    headline: `${facts.speciesTitle} lost to ${facts.causeOfDeath}; yard in mourning`,
    body: [
      `${facts.name} died peacefully, if dramatically, in the backyard this week.`,
      facts.daysKept === 0
        ? `Born of a wish to ${facts.wishText}, ${facts.name} was not fed once in ${plural(facts.daysLived, 'day')}, which friends call "a bold strategy."`
        : `Born of a wish to ${facts.wishText}, ${facts.name} was fed ${plural(facts.daysKept, 'day')} out of ${plural(facts.daysLived, 'day')}, which friends call "a real effort, at first."`,
      facts.bestStreakDays === 0
        ? `The family notes that ${facts.name} was, above all, a creature of potential.`
        : `The family notes that ${facts.name}'s best streak of ${plural(facts.bestStreakDays, 'day')} still stands as a backyard record.`,
    ],
  }),
];

/** Funny, deterministic obituary used when on-device generation is unavailable, slow, or fails. */
export function templateObituary(facts: ObituaryFacts): TemplateObituary {
  const hash = nameHash(facts.name);
  const template = TEMPLATES[hash % TEMPLATES.length];
  const survivedBy = SURVIVED_BY[hash % SURVIVED_BY.length];
  return {
    ...template(facts),
    survivedBy: survivedBy(facts.name),
    service: SERVICES[hash % SERVICES.length],
  };
}

/** The obituary body as stored on the pet (`Wishling.eulogy`). The headline is always the template's. */
export function templateObituaryText(obituary: TemplateObituary): string {
  return [...obituary.body, obituary.survivedBy, obituary.service].join(' ');
}

/** System instructions for the on-device model. */
export const OBITUARY_INSTRUCTIONS = [
  'You write short, funny obituaries for The Backyard Gazette, a tiny newspaper about backyard pets.',
  'Tone: deadpan, warm and affectionate, like a small-town paper taking a pet very seriously. Never mean, no profanity.',
  'Write plain text only: no headline, no markdown, no lists, no quotation marks around the whole thing.',
  'Write three or four short sentences, under 90 words in total.',
  'End with one sentence that begins "<name> is survived by" and names one or two things from the yard:',
  'a tire swing, a squirrel, the apple tree, the watering can, or a red ball.',
  'Never mention AI, apps, phones, or that this is generated.',
].join(' ');

export function obituaryPrompt(facts: ObituaryFacts): string {
  return [
    `Name: ${facts.name}`,
    `Kind of creature: ${facts.speciesTitle}`,
    `Hatched from the wish: "${facts.wishText}"`,
    `Lived: ${plural(facts.daysLived, 'day')}`,
    `Days the wish was kept: ${facts.daysKept}`,
    `Days the wish was broken: ${facts.daysBroken}`,
    `Best streak: ${plural(facts.bestStreakDays, 'day')}`,
    `Cause of death: ${facts.causeOfDeath}`,
    'Write the obituary.',
  ].join('\n');
}
