import { haptics } from '@/services/haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput } from 'react-native';

import { Button, fieldLabelStyle, inputFocusedStyle, inputStyle, SetupCard } from '@/components/ui';
import { wishUsesSteps } from '@/domain/permissions';
import { traitsForWish } from '@/domain/traits';
import { useSetupDraftStore } from '@/state/setupDraft';
import { useWishlingStore } from '@/state/wishling';
import { colors } from '@/theme';

/** Step 3 (mockup 03): the egg has hatched (setup/_layout swaps it for the pet). Name it, any name. */
export default function NameScreen() {
  const intent = useSetupDraftStore((state) => state.intent);
  const goal = useSetupDraftStore((state) => state.goal);
  const resetDraft = useSetupDraftStore((state) => state.reset);
  const adopt = useWishlingStore((state) => state.adopt);
  // Deliberately empty: the demo types the name live.
  const [name, setName] = useState('');
  const [focused, setFocused] = useState(false);
  const traits = traitsForWish({ intent, goal });
  const canOpen = name.trim().length > 0;

  const openGate = () => {
    if (!canOpen) return;
    void haptics.fed();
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
      subtitle={`Your ${wishUsesSteps({ intent, goal }) ? 'walks' : 'wish'} grew a curious little explorer.`}
      footer={<Button label="Open the garden gate" disabled={!canOpen} onPress={openGate} testID="name-open-gate" />}>
      <Text style={fieldLabelStyle}>Wishling name</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Give them a name"
        placeholderTextColor={colors.grey}
        style={[inputStyle, focused && inputFocusedStyle]}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel="Wishling name"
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
