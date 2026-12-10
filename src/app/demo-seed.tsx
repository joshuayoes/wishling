import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { palette } from '@/components/ui';
import { buildSeededWishling, isSeedState } from '@/domain/demoSeed';
import { useHydrated } from '@/hooks/use-hydrated';
import { getSimulatedNow, useClockStore } from '@/state/clock';
import { useWelcomeStore } from '@/state/welcome';
import { useWishlingStore } from '@/state/wishling';

/** Seeding is a demo tool: dev builds, or builds made with EXPO_PUBLIC_DEMO_CONTROLS=1. */
const SEEDING_ENABLED = __DEV__ || process.env.EXPO_PUBLIC_DEMO_CONTROLS === '1';

type SeedParams = { wish?: string; intent?: string; name?: string; state?: string };

/**
 * `wishling://demo-seed?wish=…&intent=start|stop&name=…&state=thriving|hungry|starving|dying|dead`
 * replaces the current pet with one already in that life state, skips the welcome poster and
 * opens the yard (or the grave). Used to fill a wall of simulators with different pets.
 */
export default function DemoSeedScreen() {
  const params = useLocalSearchParams<SeedParams>();
  const hydrated = useHydrated();
  const seeded = useRef(false);

  useEffect(() => {
    if (!hydrated || !SEEDING_ENABLED || seeded.current) return;
    const state = params.state ?? 'thriving';
    const goal = params.wish?.trim();
    const name = params.name?.trim();
    if (!goal || !name || !isSeedState(state)) return;
    useClockStore.getState().reset();
    const id = `seed-${Date.now().toString(36)}`;
    const wishling = buildSeededWishling(
      { wish: { intent: params.intent === 'stop' ? 'stop' : 'start', goal }, name, state },
      getSimulatedNow(),
      id
    );
    useWishlingStore.setState({ wishling, stepMode: 'demo' });
    useWelcomeStore.getState().dismiss();
    seeded.current = true;
    router.replace({ pathname: '/pet/[id]', params: { id } });
  }, [hydrated, params.intent, params.name, params.state, params.wish]);

  if (!SEEDING_ENABLED) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cream }}>
      <ActivityIndicator color={palette.accent} />
    </View>
  );
}
