import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, palette, SetupCard } from '@/components/ui';
import type { WishIntent } from '@/domain/wishling';
import { useSetupDraftStore } from '@/state/setupDraft';

const INTENTS: Array<{ value: WishIntent; label: string }> = [
  { value: 'start', label: 'Start doing' },
  { value: 'stop', label: 'Stop doing' },
];

/** Step 1 (mockup 01): plant a wish — start or stop doing something. */
export default function WishScreen() {
  const intent = useSetupDraftStore((state) => state.intent);
  const goal = useSetupDraftStore((state) => state.goal);
  const setIntent = useSetupDraftStore((state) => state.setIntent);
  const setGoal = useSetupDraftStore((state) => state.setGoal);
  const canContinue = goal.trim().length > 0;

  return (
    <SetupCard
      step={1}
      title="Plant a wish"
      subtitle="What would you like to change?"
      footer={
        <Button label="Continue" disabled={!canContinue} onPress={() => router.push('/setup/connect')} testID="wish-next" />
      }>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {INTENTS.map((option) => {
          const selected = option.value === intent;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setIntent(option.value)}
              style={[styles.choice, selected && styles.choiceSelected]}>
              <View style={[styles.radio, selected && styles.radioSelected]}>
                {selected && <Text style={styles.radioCheck}>✓</Text>}
              </View>
              <Text style={[styles.choiceLabel, selected && styles.choiceLabelSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.label}>My resolution</Text>
      <TextInput
        value={goal}
        onChangeText={setGoal}
        placeholder={intent === 'start' ? 'Walk 10,000 steps a day' : 'Doomscrolling after midnight'}
        placeholderTextColor={palette.grey}
        style={styles.input}
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        testID="wish-goal"
      />
    </SetupCard>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', gap: 10 },
  choice: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: palette.line,
    backgroundColor: palette.card,
  },
  choiceSelected: { backgroundColor: palette.accent, borderColor: palette.accent },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: palette.grey,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  radioCheck: { color: palette.accent, fontSize: 14, fontWeight: '900' },
  choiceLabel: { fontSize: 16, fontWeight: '600', color: palette.ink },
  choiceLabelSelected: { color: '#FFFFFF' },
  label: { fontSize: 15, fontWeight: '600', color: palette.ink, marginTop: 4 },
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
