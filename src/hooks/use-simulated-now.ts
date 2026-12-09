import { useEffect, useState } from 'react';

import { useClockStore } from '@/state/clock';

/** Simulated "now", re-rendering on every time-skip and once per `tickMs` of real time (real time may lag by < tickMs). */
export function useSimulatedNow(tickMs = 30_000): number {
  const skipOffsetMs = useClockStore((state) => state.skipOffsetMs);
  const [realNow, setRealNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setRealNow(Date.now()), tickMs);
    return () => clearInterval(interval);
  }, [tickMs]);

  return realNow + skipOffsetMs;
}
