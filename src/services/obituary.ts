import { buildObituaryFacts, type ObituaryFacts } from '@/domain/obituary';
import { addLocalDays, startOfLocalDay } from '@/domain/time';
import { classifyDays, deathTimestamp, deriveWishlingVitals } from '@/domain/vitals';
import type { Wishling } from '@/domain/wishling';
import { useWishlingStore } from '@/state/wishling';

import { writeObituaryOnce, type ObituaryText } from './eulogy';

/**
 * When this pet died, or (while dying) when it will if today goes unkept: the end of today.
 * Health only falls when a day is judged, so death lands at a day's end (or a stop-wish slip).
 */
export function projectedDeathAt(wishling: Wishling, simulatedNow: number): number {
  return wishling.diedAt ?? deathTimestamp(wishling, simulatedNow) ?? addLocalDays(startOfLocalDay(simulatedNow), 1);
}

/** Facts as of the (actual or projected) moment of death, so a pre-written obituary stays truthful. */
export function obituaryFactsFor(wishling: Wishling, simulatedNow: number, speciesTitle?: string): ObituaryFacts {
  const diedAt = projectedDeathAt(wishling, simulatedNow);
  const atDeath = Math.max(diedAt, wishling.createdAt);
  return buildObituaryFacts({
    wishling,
    vitals: deriveWishlingVitals(wishling, atDeath),
    days: classifyDays(wishling, atDeath),
    diedAt,
    speciesTitle,
  });
}

/**
 * Makes sure the pet has an obituary on file: kicks off on-device generation (or the template)
 * and stores the result with `setEulogy`. Safe to call repeatedly; the pre-warm at "dying" and
 * the funeral screen share one in-flight generation.
 */
export async function ensureObituary(wishling: Wishling, simulatedNow: number, speciesTitle?: string): Promise<ObituaryText | null> {
  if (wishling.eulogy !== null && wishling.eulogySource !== null) {
    return { text: wishling.eulogy, source: wishling.eulogySource === 'onDevice' ? 'ai' : 'template' };
  }
  const written = await writeObituaryOnce(wishling.id, obituaryFactsFor(wishling, simulatedNow, speciesTitle));
  const { wishling: latest, setEulogy } = useWishlingStore.getState();
  // The pet may have been reset (Make a new wish) while the model was thinking.
  if (latest?.id !== wishling.id) return null;
  if (latest.eulogy === null) setEulogy(written.text, written.source === 'ai' ? 'onDevice' : 'template');
  return written;
}
