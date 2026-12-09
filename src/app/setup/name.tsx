import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';

import { Button, palette, SetupCard } from '@/components/ui';
import { traitsForWish } from '@/domain/traits';
import { describeWish } from '@/domain/wish';
import { useSetupDraftStore } from '@/state/setupDraft';
import { useWishlingStore } from '@/state/wishling';

/** Step 3 (mockup 03): the egg has hatched (setup/_layout swaps it for the pet). Name it, any name. */
export default function NameScreen() {
  const intent = useSetupDraftStore((state) => state.intent);
  const goal = useSetupDraftStore((state) => state.goal);
  const resetDraft = useSetupDraftStore((state) => state.reset);
  const adopt = useWishlingStore((state) => state.adopt);
  // Deliberately empty: the demo types the name live.
  const [name, setName] = useState('');
  const traits = traitsForWish({ intent, goal });
  const canOpen = name.trim().length > 0;

  const openGate = () => {
    if (!canOpen) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    adopt({ intent, goal }, name);
    const wishlingId = useWishlingStore.getState().wishling?.id;
    resetDraft();
    if (!wishlingId) return;
    if (router.canDismiss()) router.dismissAll();
    router.replace({ pathname: '/pet/[id]', params: { id: wishlingId, welcome: '1' } });
  };

  return (
    <SetupCard
      step={3}
      title={`Meet your ${traits.speciesTitle}`}
      subtitle={`Your wish to ${describeWish({ intent, goal })} hatched a curious little explorer.`}
      footer={<Button label="Open the garden gate" disabled={!canOpen} onPress={openGate} testID="name-open-gate" />}>
      <Text style={styles.label}>Wishling name</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Give them a name"
        placeholderTextColor={palette.grey}
        style={styles.input}
        maxLength={24}
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={openGate}
        testID="name-input"
      />
    </SetupCard>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 15, fontWeight: '600', color: palette.ink },
  input: {
    backgroundColor: palette.card,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: palette.line,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 17,
    color: palette.ink,
  },
});
