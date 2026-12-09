import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, fieldLabelStyle, inputFocusedStyle, inputStyle, SetupCard, Squishy } from '@/components/ui';
import type { WishIntent } from '@/domain/wishling';
import { useSetupDraftStore } from '@/state/setupDraft';
import { colors, DISPLAY_MAX_FONT_SCALE, radii, type } from '@/theme';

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
  const [focused, setFocused] = useState(false);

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
            <Squishy
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              onPress={() => setIntent(option.value)}
              containerStyle={styles.choiceHit}
              style={[styles.choice, selected && styles.choiceSelected]}>
              <View style={[styles.radio, selected && styles.radioSelected]}>
                {selected && <Text style={styles.radioCheck}>✓</Text>}
              </View>
              <Text
                maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE}
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.choiceLabel, selected && styles.choiceLabelSelected]}>
                {option.label}
              </Text>
            </Squishy>
          );
        })}
      </View>
      <Text style={fieldLabelStyle}>My resolution</Text>
      <TextInput
        value={goal}
        onChangeText={setGoal}
        placeholder={intent === 'start' ? 'Walk 10,000 steps a day' : 'Doomscrolling after midnight'}
        placeholderTextColor={colors.grey}
        style={[inputStyle, focused && inputFocusedStyle]}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel="My resolution"
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        testID="wish-goal"
      />
    </SetupCard>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', gap: 10 },
  choiceHit: { flex: 1 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 4,
    borderBottomColor: colors.secondaryDeep,
    backgroundColor: colors.surface,
  },
  choiceSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    borderBottomColor: colors.primaryDeep,
  },
  radio: {
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.grey,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  radioCheck: { color: colors.primary, fontSize: 15, fontWeight: '900' },
  choiceLabel: { ...type.label, color: colors.ink, flexShrink: 1 },
  choiceLabelSelected: { color: '#FFFFFF' },
});
