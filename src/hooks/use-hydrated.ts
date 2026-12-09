import { useEffect, useState } from 'react';

import { useClockStore } from '@/state/clock';
import { useWishlingStore } from '@/state/wishling';

function bothHydrated(): boolean {
  return useWishlingStore.persist.hasHydrated() && useClockStore.persist.hasHydrated();
}

/** True once the persisted pet and clock stores have loaded from expo-sqlite, so routing can trust them. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(bothHydrated);

  useEffect(() => {
    const update = () => setHydrated(bothHydrated());
    const unsubscribePet = useWishlingStore.persist.onFinishHydration(update);
    const unsubscribeClock = useClockStore.persist.onFinishHydration(update);
    update();
    return () => {
      unsubscribePet();
      unsubscribeClock();
    };
  }, []);

  return hydrated;
}
