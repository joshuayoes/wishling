import { router } from 'expo-router';
import { Pedometer } from 'expo-sensors';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, palette, SetupScaffold } from '@/components/ui';
import { DAILY_STEP_GOAL } from '@/domain/steps';
import type { StepMode } from '@/domain/stepSync';
import { useWishlingStore } from '@/state/wishling';

type ConnectStatus = 'idle' | 'asking' | 'unavailable' | 'denied';

const STATUS_COPY: Record<Exclude<ConnectStatus, 'idle' | 'asking'>, string> = {
  unavailable: "This device has no step counter (the Simulator doesn't). We'll use demo steps instead.",
  denied: 'Motion access was declined. You can turn it on later in Settings — for now, demo steps.',
};

/** Step 2: connect the pedometer so hitting 10k steps feeds the pet. */
export default function ConnectScreen() {
  const setStepMode = useWishlingStore((state) => state.setStepMode);
  const [status, setStatus] = useState<ConnectStatus>('idle');

  const continueWith = (mode: StepMode) => {
    setStepMode(mode);
    router.push('/setup/name');
  };

  const connectSteps = async () => {
    setStatus('asking');
    try {
      const available = await Pedometer.isAvailableAsync();
      if (!available) return setStatus('unavailable');
      const permission = await Pedometer.requestPermissionsAsync();
      if (!permission.granted) return setStatus('denied');
      continueWith('pedometer');
    } catch {
      setStatus('unavailable');
    }
  };

  const fellBack = status === 'unavailable' || status === 'denied';

  return (
    <SetupScaffold
      step={2}
      title="Connect your steps"
      subtitle={`Your pet eats when you hit ${DAILY_STEP_GOAL.toLocaleString()} steps in a day. Miss days and it gets hungry.`}
      footer={
        fellBack ? (
          <Button label="Use demo steps" onPress={() => continueWith('demo')} testID="connect-demo" />
        ) : (
          <>
            <Button
              label={status === 'asking' ? 'Connecting…' : 'Connect steps'}
              disabled={status === 'asking'}
              onPress={connectSteps}
              testID="connect-steps"
            />
            <Button label="Use demo steps" variant="ghost" onPress={() => continueWith('demo')} />
          </>
        )
      }>
      <View style={styles.card}>
        <Text style={styles.cardEmoji}>👟</Text>
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>{DAILY_STEP_GOAL.toLocaleString()} steps = 1 meal</Text>
          <Text style={styles.cardBody}>We read today&apos;s step count from your iPhone&apos;s motion sensor. Nothing leaves your phone.</Text>
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardEmoji}>✋</Text>
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>Or check in by hand</Text>
          <Text style={styles.cardBody}>Did it another way? Tap Check in on your pet&apos;s screen.</Text>
        </View>
      </View>
      {fellBack && <Text style={styles.notice}>{STATUS_COPY[status]}</Text>}
    </SetupScaffold>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 14, backgroundColor: palette.card, borderRadius: 18, padding: 16, alignItems: 'center' },
  cardEmoji: { fontSize: 36 },
  cardText: { flex: 1, gap: 4 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: palette.ink },
  cardBody: { fontSize: 15, lineHeight: 21, color: palette.muted },
  notice: { fontSize: 15, lineHeight: 21, color: palette.accent, textAlign: 'center' },
});
