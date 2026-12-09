import { useEffect, useState } from 'react';

import { useClockStore } from '@/state/clock';
import { useWishlingStore } from '@/state/wishling';

/**
 * Simulated "now" for rendering. Re-reads the real clock every `tickMs`, and immediately
 * whenever the clock or pet store changes, so a check-in stamped at getSimulatedNow() is
 * never "in the future" relative to the vitals the screen derives.
 */
export function useSimulatedNow(tickMs = 30_000): number {
  const skipOffsetMs = useClockStore((state) => state.skipOffsetMs);
  const [realNow, setRealNow] = useState(() => Date.now());

  useEffect(() => {
    const refresh = () => setRealNow(Date.now());
    const interval = setInterval(refresh, tickMs);
    const unsubscribeClock = useClockStore.subscribe(refresh);
    const unsubscribePet = useWishlingStore.subscribe(refresh);
    return () => {
      clearInterval(interval);
      unsubscribeClock();
      unsubscribePet();
    };
  }, [tickMs]);

  return realNow + skipOffsetMs;
}
