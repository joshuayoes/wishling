import { haptics } from '@/services/haptics';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { GRAVE_VEIL_IN_MS } from '@/components/GraveVeil';
import { deriveWishlingVitals } from '@/domain/vitals';
import { useHydrated } from '@/hooks/use-hydrated';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import { useDeathBeatStore } from '@/state/deathBeat';
import { useWishlingStore } from '@/state/wishling';

import { ensureObituary } from './obituary';

/** How long we watch Pip lie where it fell before the grave appears (the fall itself is ~0.9 s). */
export const DEATH_BEAT_MS = 2800;
/** How long the grave stays under the lifting dusk before the veil starts to clear. */
const GRAVE_REVEAL_HOLD_MS = 250;

/**
 * Mounted once in the root layout. Watches the one pet from any screen:
 * - at "dying" it pre-writes the obituary, so the Gazette never waits on the model;
 * - the moment it dies *while you watched it alive this session*, it stamps diedAt, fires a
 *   heavy haptic, lets Pip fall over and lie still for a beat, then a dusk falls over the yard
 *   and lifts on the grave. The Gazette is one tap away from there ("Read their story"); it no
 *   longer opens by itself. Cold-launching into an already-dead pet only stamps diedAt; the home
 *   route shows the grave.
 */
export function DeathWatcher() {
  const router = useRouter();
  const hydrated = useHydrated();
  const wishling = useWishlingStore((state) => state.wishling);
  const markDead = useWishlingStore((state) => state.markDead);
  const setFallingId = useDeathBeatStore((state) => state.setFallingId);
  const setVeiled = useDeathBeatStore((state) => state.setVeiled);
  const pathname = usePathname();
  /** Read inside the death-beat timer, which outlives the render it was scheduled in. */
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);
  const simulatedNow = useSimulatedNow(5_000);

  /** The pet id last seen alive in this session (arms the death scene). */
  const seenAliveIdRef = useRef<string | null>(null);
  /** The pet id whose death scene we already played (fires once). */
  const graveShownForRef = useRef<string | null>(null);
  /** Pending death-beat timers; cleared only on unmount so re-renders don't cancel the scene. */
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
    if (watchedItDie && graveShownForRef.current !== wishling.id) {
      graveShownForRef.current = wishling.id;
      const wishlingId = wishling.id;
      setFallingId(wishlingId);
      void haptics.heartbeatStop();
      const later = (delayMs: number, run: () => void) => timersRef.current.push(setTimeout(run, delayMs));
      later(DEATH_BEAT_MS, () => {
        // Died while you were elsewhere (rare: skip lives on the pet screen): bring the yard back.
        if (pathnameRef.current !== `/pet/${wishlingId}`) {
          router.navigate({ pathname: '/pet/[id]', params: { id: wishlingId } });
        }
        setVeiled(true);
        // Under full dusk, swap fallen Pip for the headstone, then let the dusk lift on the grave.
        later(GRAVE_VEIL_IN_MS, () => {
          setFallingId(null);
          later(GRAVE_REVEAL_HOLD_MS, () => setVeiled(false));
        });
      });
    }
  }, [wishling, lifeState, simulatedNow, markDead, router, setFallingId, setVeiled]);

  return null;
}
