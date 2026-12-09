import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, palette, SetupScaffold } from '@/components/ui';
import { describeWish } from '@/domain/wish';
import type { WishIntent } from '@/domain/wishling';
import { useSetupDraftStore } from '@/state/setupDraft';

const INTENTS: Array<{ value: WishIntent; label: string }> = [
  { value: 'start', label: 'Start' },
  { value: 'stop', label: 'Stop' },
];

/** Step 1: what do you wish you did (or didn't)? */
export default function WishScreen() {
  const intent = useSetupDraftStore((state) => state.intent);
  const goal = useSetupDraftStore((state) => state.goal);
  const setIntent = useSetupDraftStore((state) => state.setIntent);
  const setGoal = useSetupDraftStore((state) => state.setGoal);
  const canContinue = goal.trim().length > 0;

  return (
    <SetupScaffold
      step={1}
      title="Make a wish"
      subtitle="A little creature will hatch from it. Keep your wish and it thrives."
      footer={<Button label="Next" disabled={!canContinue} onPress={() => router.push('/setup/connect')} testID="wish-next" />}>
      <Text style={styles.label}>I wish I would…</Text>
      <View style={styles.segmented} accessibilityRole="radiogroup">
        {INTENTS.map((option) => {
          const selected = option.value === intent;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setIntent(option.value)}
              style={[styles.segment, selected && styles.segmentSelected]}>
              <Text style={[styles.segmentLabel, selected && styles.segmentLabelSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        value={goal}
        onChangeText={setGoal}
        placeholder={intent === 'start' ? 'walk 10,000 steps a day' : 'doomscrolling after midnight'}
        placeholderTextColor={palette.grey}
        style={styles.input}
        multiline
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        testID="wish-goal"
      />
      <Text style={styles.preview}>
        “I wish I would {describeWish({ intent, goal })}.”
      </Text>
    </SetupScaffold>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 15, fontWeight: '600', color: palette.muted, textTransform: 'uppercase', letterSpacing: 1 },
  segmented: { flexDirection: 'row', backgroundColor: palette.accentSoft, borderRadius: 14, padding: 4 },
  segment: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  segmentSelected: { backgroundColor: palette.card },
  segmentLabel: { fontSize: 17, fontWeight: '600', color: palette.muted },
  segmentLabelSelected: { color: palette.accent },
  input: {
    backgroundColor: palette.card,
    borderRadius: 16,
    padding: 16,
    fontSize: 22,
    fontWeight: '600',
    color: palette.ink,
    minHeight: 96,
  },
  preview: { fontSize: 17, fontStyle: 'italic', color: palette.muted },
});
