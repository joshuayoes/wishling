import { haptics } from '@/services/haptics';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { deriveWishlingVitals } from '@/domain/vitals';
import { useHydrated } from '@/hooks/use-hydrated';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import { useDeathBeatStore } from '@/state/deathBeat';
import { useWishlingStore } from '@/state/wishling';

import { ensureObituary } from './obituary';

/** How long we watch Pip lie where it fell before the funeral opens (the fall itself is ~0.9 s). */
export const DEATH_BEAT_MS = 2800;
/** Keep Pip (not the headstone) behind the funeral until its push animation has covered the yard. */
const HEADSTONE_SWAP_DELAY_MS = 700;

/**
 * Mounted once in the root layout. Watches the one pet from any screen:
 * - at "dying" it pre-writes the obituary, so the funeral never waits on the model;
 * - the moment it dies *while you watched it alive this session*, it stamps diedAt, fires a
 *   heavy haptic, lets Pip fall over and lie still for a beat, then opens the funeral. Cold-launching into an already-dead pet only stamps
 *   diedAt; the home route shows the memorial instead.
 */
export function DeathWatcher() {
  const router = useRouter();
  const hydrated = useHydrated();
  const wishling = useWishlingStore((state) => state.wishling);
  const markDead = useWishlingStore((state) => state.markDead);
  const setFallingId = useDeathBeatStore((state) => state.setFallingId);
  const simulatedNow = useSimulatedNow(5_000);

  /** The pet id last seen alive in this session (arms the funeral). */
  const seenAliveIdRef = useRef<string | null>(null);
  /** The pet id whose funeral we already opened (fires once). */
  const funeralOpenedForRef = useRef<string | null>(null);
  /** Pending death-beat timers; cleared only on unmount so re-renders don't cancel the funeral. */
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach(clearTimeout);
  }, []);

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
      const wishlingId = wishling.id;
      setFallingId(wishlingId);
      void haptics.heartbeatStop();
      timersRef.current.push(
        setTimeout(() => {
          router.push({ pathname: '/funeral/[id]', params: { id: wishlingId } });
          timersRef.current.push(setTimeout(() => setFallingId(null), HEADSTONE_SWAP_DELAY_MS));
        }, DEATH_BEAT_MS)
      );
    }
  }, [wishling, lifeState, simulatedNow, markDead, router, setFallingId]);

  return null;
}
