import * as Haptics from 'expo-haptics';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PipStage } from '@/components/PipStage';
import { Button, palette } from '@/components/ui';
import { createSimulatedStepSource } from '@/domain/steps';
import { createDemoStepScript, stepProgress } from '@/domain/stepSync';
import { isSameLocalDay, startOfLocalDay } from '@/domain/time';
import { deriveWishlingVitals, hasNewlyDied, hungerToSceneCondition } from '@/domain/vitals';
import { describeWish } from '@/domain/wish';
import type { LifeState } from '@/domain/wishling';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import { useTodaySteps } from '@/hooks/use-today-steps';
import { getSimulatedNow, useClockStore } from '@/state/clock';
import { useWishlingStore } from '@/state/wishling';

/** Time-skip and reset controls: always in dev builds, and in builds made with EXPO_PUBLIC_DEMO_CONTROLS=1. */
const SHOW_DEMO_CONTROLS = __DEV__ || process.env.EXPO_PUBLIC_DEMO_CONTROLS === '1';

const LIFE_STATE_LABEL: Record<LifeState, string> = {
  thriving: '✨ Thriving',
  hungry: '🍽️ Hungry',
  starving: '😣 Starving',
  dying: '🥀 Dying',
  dead: '🪦 Gone',
};

const LIFE_STATE_COLOR: Record<LifeState, string> = {
  thriving: palette.leaf,
  hungry: '#D9A13B',
  starving: '#D9773B',
  dying: '#B5443A',
  dead: palette.grey,
};

export default function PetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const wishling = useWishlingStore((state) => state.wishling);
  const stepMode = useWishlingStore((state) => state.stepMode);
  const checkIn = useWishlingStore((state) => state.checkIn);
  const markDead = useWishlingStore((state) => state.markDead);
  const syncSteps = useWishlingStore((state) => state.syncSteps);
  const skipDays = useClockStore((state) => state.skipDays);
  const simulatedNow = useSimulatedNow();
  const todaySteps = useTodaySteps(stepMode, wishling?.createdAt ?? null, simulatedNow);
  const [cameraMode, setCameraMode] = useState<'yard' | 'pip'>('yard');
  const [toast, setToast] = useState<string | null>(null);
  const [pulse] = useState(() => new Animated.Value(1));

  const vitals = wishling ? deriveWishlingVitals(wishling, simulatedNow) : null;
  const fedToday = wishling?.checkIns.some((entry) => isSameLocalDay(entry.at, simulatedNow)) ?? false;
  // Only trust a step count tagged for the simulated day on screen: right after a skip the
  // previous day's count is still in state, and feeding from it would feed the wrong day.
  const stepsAreForToday = todaySteps !== null && todaySteps.dayStartMs === startOfLocalDay(simulatedNow);
  const stepCountToday = stepsAreForToday ? todaySteps.steps : 0;
  const progress = stepProgress(stepCountToday);

  function celebrate(message: string) {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Visual twin of the haptic, since the Simulator can't vibrate.
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1.08, duration: 120, useNativeDriver: true }),
      Animated.spring(pulse, { toValue: 1, friction: 3, useNativeDriver: true }),
    ]).start();
    setToast(message);
    setTimeout(() => setToast(null), 1800);
  }

  // DeathWatcher (local for now): stamp diedAt the first time vitals say dead.
  useEffect(() => {
    if (wishling && vitals && hasNewlyDied(wishling, vitals)) markDead();
  }, [wishling, vitals, markDead]);

  // Auto check-in once today's steps reach the goal (pedometer live, or the demo script).
  const goalMet = stepsAreForToday && progress.metGoal;
  const isDead = vitals?.lifeState === 'dead';
  useEffect(() => {
    if (!goalMet || fedToday || isDead) return;
    checkIn('steps', { stepCount: stepCountToday });
    const timer = setTimeout(() => celebrate(`${stepCountToday.toLocaleString()} steps — fed!`), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per goal crossing, not per step
  }, [goalMet, fedToday, isDead]);

  if (!wishling || !vitals || wishling.id !== id) return <Redirect href="/" />;

  const onCheckIn = () => {
    checkIn('manual');
    celebrate(fedToday ? 'Extra love! (already fed today)' : 'Checked in — fed!');
  };

  const onSkipDay = async () => {
    Haptics.selectionAsync();
    const from = getSimulatedNow();
    skipDays(1);
    const to = getSimulatedNow();
    if (stepMode === 'demo') {
      await syncSteps(from, to, createSimulatedStepSource(createDemoStepScript(wishling.createdAt)));
    }
  };

  const onStartOver = () => {
    useWishlingStore.getState().reset();
    useClockStore.getState().reset();
    router.replace('/');
  };

  const dayNumber = Math.floor(vitals.ageDays) + 1;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.name}>{wishling.name}</Text>
          <Text style={styles.wish} numberOfLines={2}>
            I wish I would {describeWish(wishling.wish)}
          </Text>
        </View>

        <Animated.View style={[styles.stageWrap, { transform: [{ scale: pulse }] }]}>
          <PipStage condition={hungerToSceneCondition(vitals)} cameraMode={cameraMode} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setCameraMode((mode) => (mode === 'yard' ? 'pip' : 'yard'))}
            style={styles.cameraToggle}>
            <Text style={styles.cameraToggleLabel}>{cameraMode === 'yard' ? '🔍 Pip' : '🏡 Yard'}</Text>
          </Pressable>
          {toast && (
            <View style={styles.toast}>
              <Text style={styles.toastLabel}>{toast}</Text>
            </View>
          )}
        </Animated.View>

        <View style={styles.row}>
          <Text style={[styles.lifeState, { color: LIFE_STATE_COLOR[vitals.lifeState] }]}>
            {LIFE_STATE_LABEL[vitals.lifeState]}
          </Text>
          <Text style={styles.meta}>
            Day {dayNumber} · Best streak {vitals.longestStreakDays}d
          </Text>
        </View>

        <Meter label="Hunger" value={`${Math.round(vitals.hunger)}%`} fraction={vitals.hunger / 100} color={LIFE_STATE_COLOR[vitals.lifeState]} />
        <Meter
          label={stepMode === 'pedometer' ? "Today's steps" : "Today's steps (demo)"}
          value={`${progress.steps.toLocaleString()} / ${progress.goal.toLocaleString()}`}
          fraction={progress.fraction}
          color={palette.leaf}
        />

        {isDead ? (
          <Button
            label="Say goodbye"
            onPress={() => router.push({ pathname: '/funeral/[id]', params: { id: wishling.id } })}
            testID="pet-funeral"
          />
        ) : (
          <Button label={fedToday ? 'Checked in today ✓ (tap again)' : 'Check in'} onPress={onCheckIn} testID="pet-check-in" />
        )}

        {SHOW_DEMO_CONTROLS && (
          <View style={styles.demo}>
            <Text style={styles.demoLabel}>Demo controls</Text>
            <View style={styles.demoRow}>
              <Button label="Skip a day ⏩" variant="secondary" onPress={onSkipDay} style={styles.demoButton} testID="pet-skip-day" />
              <Button label="Start over" variant="secondary" onPress={onStartOver} style={styles.demoButton} />
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

type MeterProps = { label: string; value: string; fraction: number; color: string };

function Meter({ label, value, fraction, color }: MeterProps) {
  return (
    <View style={styles.meter}>
      <View style={styles.meterHeader}>
        <Text style={styles.meterLabel}>{label}</Text>
        <Text style={styles.meterValue}>{value}</Text>
      </View>
      <View style={styles.meterTrack}>
        <View style={[styles.meterFill, { width: `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.cream },
  content: { padding: 20, gap: 16 },
  header: { gap: 4 },
  name: { fontSize: 34, fontWeight: '800', color: palette.ink },
  wish: { fontSize: 16, color: palette.muted },
  stageWrap: { height: 340, borderRadius: 24, overflow: 'hidden' },
  cameraToggle: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cameraToggleLabel: { fontSize: 14, fontWeight: '600', color: palette.ink },
  toast: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    backgroundColor: 'rgba(59,42,30,0.88)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  toastLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lifeState: { fontSize: 20, fontWeight: '800' },
  meta: { fontSize: 14, color: palette.muted },
  meter: { gap: 6 },
  meterHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  meterLabel: { fontSize: 14, fontWeight: '600', color: palette.muted },
  meterValue: { fontSize: 14, fontWeight: '700', color: palette.ink },
  meterTrack: { height: 12, borderRadius: 6, backgroundColor: palette.accentSoft, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 6 },
  demo: { marginTop: 8, gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: palette.grey, paddingTop: 12 },
  demoLabel: { fontSize: 13, fontWeight: '700', color: palette.grey, textTransform: 'uppercase', letterSpacing: 1 },
  demoRow: { flexDirection: 'row', gap: 10 },
  demoButton: { flex: 1, paddingVertical: 12 },
});
