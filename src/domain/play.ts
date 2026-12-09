import type { PlayDayRecord, PlayKind, Wishling } from './wishling';

/**
 * Yard play is a small treat on top of the wish, never a replacement for it.
 * - Each *different* kind of play today adds +2 (petting twice is still +2).
 * - At most +6 a day, so three kinds fill it and walking (+15) still matters most.
 * - It's a lift for the rest of today only: at midnight it's gone, and only the wish counts.
 *   So play never changes the ledger, never delays death and never revives the dead.
 *   (Banking it would let a presenter who plays after the demo walk push death to skip 6.)
 * - A slip spoils today's treat (stop wishes).
 * - A starving Pip (health below 40) won't play, so play can't rescue it either.
 */
export const PLAY_RULES = {
  perKind: 2,
  dailyCap: 6,
  /** Below this health Pip is too weak to play (matches the scene's muted play level). */
  minHealthToPlay: 40,
} as const;

export const PLAY_KINDS: ReadonlyArray<PlayKind> = ['pet', 'fetch', 'apple', 'swing'];

function playRecordFor(wishling: Wishling, dayStartMs: number): PlayDayRecord | undefined {
  // `?? []` tolerates pets persisted before play records existed.
  return (wishling.playDays ?? []).find((record) => record.dayStartMs === dayStartMs);
}

/** Health bonus play earned on one local day: +2 per distinct kind, capped at +6. */
export function playBonusForDay(wishling: Wishling, dayStartMs: number): number {
  const kinds = playRecordFor(wishling, dayStartMs)?.kinds ?? [];
  return Math.min(PLAY_RULES.dailyCap, new Set(kinds).size * PLAY_RULES.perKind);
}

/** Adds a play kind to a day. Returns the same object when nothing changed (already played that way). */
export function withPlayRecorded(wishling: Wishling, dayStartMs: number, kind: PlayKind): Wishling {
  const existing = playRecordFor(wishling, dayStartMs);
  if (existing?.kinds.includes(kind)) return wishling;
  const others = (wishling.playDays ?? []).filter((record) => record.dayStartMs !== dayStartMs);
  const updated: PlayDayRecord = { dayStartMs, kinds: [...(existing?.kinds ?? []), kind] };
  return {
    ...wishling,
    playDays: [...others, updated].sort((first, second) => first.dayStartMs - second.dayStartMs),
  };
}
