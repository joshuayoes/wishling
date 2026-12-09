import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Animated, StyleSheet, Text, TextInput } from 'react-native';

import { Button, palette, SetupScaffold } from '@/components/ui';
import { describeWish } from '@/domain/wish';
import { useSetupDraftStore } from '@/state/setupDraft';
import { useWishlingStore } from '@/state/wishling';

/** Step 3: name the egg, then hatch. */
export default function NameScreen() {
  const intent = useSetupDraftStore((state) => state.intent);
  const goal = useSetupDraftStore((state) => state.goal);
  const name = useSetupDraftStore((state) => state.name);
  const setName = useSetupDraftStore((state) => state.setName);
  const resetDraft = useSetupDraftStore((state) => state.reset);
  const adopt = useWishlingStore((state) => state.adopt);
  const [hatching, setHatching] = useState(false);
  const [wobble] = useState(() => new Animated.Value(0));
  const canHatch = name.trim().length > 0 && !hatching;

  const hatch = () => {
    setHatching(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Visual stand-in for the haptic (the Simulator can't vibrate): a quick egg wobble.
    Animated.sequence(
      [-1, 1, -1, 1, 0].map((toValue) => Animated.timing(wobble, { toValue, duration: 90, useNativeDriver: true }))
    ).start(() => {
      adopt({ intent, goal }, name);
      const wishlingId = useWishlingStore.getState().wishling?.id;
      resetDraft();
      if (router.canDismiss()) router.dismissAll();
      if (wishlingId) router.replace({ pathname: '/pet/[id]', params: { id: wishlingId } });
    });
  };

  const rotate = wobble.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] });

  return (
    <SetupScaffold
      step={3}
      title="Name your egg"
      subtitle={`It hatches from your wish: “I wish I would ${describeWish({ intent, goal })}.”`}
      footer={<Button label={hatching ? 'Hatching…' : 'Hatch'} disabled={!canHatch} onPress={hatch} testID="name-hatch" />}>
      <Animated.Text style={[styles.egg, { transform: [{ rotate }] }]}>🥚</Animated.Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Pip"
        placeholderTextColor={palette.grey}
        style={styles.input}
        maxLength={20}
        autoCapitalize="words"
        returnKeyType="done"
        onSubmitEditing={() => canHatch && hatch()}
        testID="name-input"
      />
      <Text style={styles.hint}>You can only have one. Take good care of it.</Text>
    </SetupScaffold>
  );
}

const styles = StyleSheet.create({
  egg: { fontSize: 120, textAlign: 'center', marginVertical: 8 },
  input: {
    backgroundColor: palette.card,
    borderRadius: 16,
    padding: 16,
    fontSize: 28,
    fontWeight: '700',
    color: palette.ink,
    textAlign: 'center',
  },
  hint: { fontSize: 15, color: palette.muted, textAlign: 'center' },
});
