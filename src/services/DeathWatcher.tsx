import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { deriveWishlingVitals } from '@/domain/vitals';
import { useHydrated } from '@/hooks/use-hydrated';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import { useWishlingStore } from '@/state/wishling';

import { ensureObituary } from './obituary';

/**
 * Mounted once in the root layout. Watches the one pet from any screen:
 * - at "dying" it pre-writes the obituary, so the funeral never waits on the model;
 * - the moment it dies *while you watched it alive this session*, it stamps diedAt, fires a
 *   heavy haptic and opens the funeral. Cold-launching into an already-dead pet only stamps
 *   diedAt; the home route shows the memorial instead.
 */
export function DeathWatcher() {
  const router = useRouter();
  const hydrated = useHydrated();
  const wishling = useWishlingStore((state) => state.wishling);
  const markDead = useWishlingStore((state) => state.markDead);
  const simulatedNow = useSimulatedNow(5_000);

  /** The pet id last seen alive in this session (arms the funeral). */
  const seenAliveIdRef = useRef<string | null>(null);
  /** The pet id whose funeral we already opened (fires once). */
  const funeralOpenedForRef = useRef<string | null>(null);

  const lifeState = hydrated && wishling ? deriveWishlingVitals(wishling, simulatedNow).lifeState : null;

  useEffect(() => {
    if (!wishling || lifeState === null) return;

    if (lifeState === 'dying' || lifeState === 'dead') {
      if (wishling.eulogy === null) void ensureObituary(wishling, simulatedNow);
    }

    if (lifeState !== 'dead') {
      seenAliveIdRef.current = wishling.id;
      return;
    }

    if (wishling.diedAt === null) markDead();
    const watchedItDie = seenAliveIdRef.current === wishling.id;
    if (watchedItDie && funeralOpenedForRef.current !== wishling.id) {
      funeralOpenedForRef.current = wishling.id;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      router.push({ pathname: '/funeral/[id]', params: { id: wishling.id } });
    }
  }, [wishling, lifeState, simulatedNow, markDead, router]);

  return null;
}
