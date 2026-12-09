import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { palette } from '@/components/ui';
import { useHydrated } from '@/hooks/use-hydrated';
import { useWishlingStore } from '@/state/wishling';

/** Entry: no pet yet → setup flow; otherwise straight to the pet. */
export default function IndexScreen() {
  const hydrated = useHydrated();
  const wishlingId = useWishlingStore((state) => state.wishling?.id ?? null);

  if (!hydrated) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cream }}>
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }

  if (wishlingId === null) return <Redirect href="/setup/wish" />;
  return <Redirect href={{ pathname: '/pet/[id]', params: { id: wishlingId } }} />;
}
