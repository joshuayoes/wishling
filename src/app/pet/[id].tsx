import * as Haptics from 'expo-haptics';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PipStage } from '@/components/PipStage';
import { StatsSheet } from '@/components/StatsSheet';
import { Button, palette, titleFont } from '@/components/ui';
import { wishUsesSteps } from '@/domain/permissions';
import { createSimulatedStepSource, DAILY_STEP_GOAL } from '@/domain/steps';
import { createDemoStepScript, stepProgress } from '@/domain/stepSync';
import { isSameLocalDay, startOfLocalDay } from '@/domain/time';
import { traitsForWish } from '@/domain/traits';
import { hasNewlyDied, hungerToSceneCondition } from '@/domain/vitals';
import { describeWish } from '@/domain/wish';
import type { LifeState, WishIntent } from '@/domain/wishling';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import { useTodaySteps } from '@/hooks/use-today-steps';
import { deriveContractVitals, type TodayStatus, useContractActions, useShimSlips } from '@/shims/health-contract';
import { getSimulatedNow, useClockStore } from '@/state/clock';
import { useWishlingStore } from '@/state/wishling';

/** Time-skip and reset controls: always in dev builds, and in builds made with EXPO_PUBLIC_DEMO_CONTROLS=1. */
const SHOW_DEMO_CONTROLS = __DEV__ || process.env.EXPO_PUBLIC_DEMO_CONTROLS === '1';

/** Long-press the step counter this long to start the on-stage "walk". */
const PANTOMIME_PRESS_MS = 800;
const PANTOMIME_DURATION_MS = 5000;
const PANTOMIME_TICK_MS = 50;

const LIFE_STATE_LABEL: Record<LifeState, string> = {
  thriving: 'Thriving',
  hungry: 'Hungry',
  starving: 'Starving',
  dying: 'Fading',
  dead: 'Gone',
};

const TODAY_LABEL: Record<WishIntent, Record<TodayStatus, string>> = {
  start: { fulfilled: 'Wish kept today ✓', pending: 'Not yet today', violated: 'Missed today' },
  stop: { fulfilled: 'Kept today ✓', pending: 'So far so good', violated: 'Slipped today' },
};

function healthColor(health: number, isDead: boolean): string {
  if (isDead) return palette.grey;
  if (health > 60) return palette.leaf;
  if (health > 30) return palette.amber;
  return palette.danger;
}

type Pantomime = { dayStartMs: number; steps: number };

/** Mockup 04: the backyard. Full-bleed yard, name badge, and a pull-up stats sheet. */
export default function PetScreen() {
  const { id, welcome } = useLocalSearchParams<{ id: string; welcome?: string }>();
  const insets = useSafeAreaInsets();
  const wishling = useWishlingStore((state) => state.wishling);
  const stepMode = useWishlingStore((state) => state.stepMode);
  const checkIn = useWishlingStore((state) => state.checkIn);
  const markDead = useWishlingStore((state) => state.markDead);
  const syncSteps = useWishlingStore((state) => state.syncSteps);
  const skipDays = useClockStore((state) => state.skipDays);
  const { reportSlip, recordDailySteps } = useContractActions();
  const slipRevision = useShimSlips();
  const simulatedNow = useSimulatedNow();
  const todaySteps = useTodaySteps(stepMode, wishling?.createdAt ?? null, simulatedNow);
  const [cameraMode, setCameraMode] = useState<'yard' | 'pip'>('yard');
  const [toast, setToast] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(welcome === '1');
  const [pantomime, setPantomime] = useState<Pantomime | null>(null);
  const [pantomimeRunning, setPantomimeRunning] = useState(false);
  const [stepsPulse] = useState(() => new Animated.Value(1));
  const pantomimeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const vitals = wishling ? deriveContractVitals(wishling, simulatedNow, slipRevision) : null;
  const todayStart = startOfLocalDay(simulatedNow);
  const fedToday = wishling?.checkIns.some((entry) => isSameLocalDay(entry.at, simulatedNow)) ?? false;
  const stepsCheckInToday = wishling?.checkIns.find(
    (entry) => entry.source === 'steps' && isSameLocalDay(entry.at, simulatedNow)
  );

  // Steps shown for today: a pantomimed walk wins; then a real pedometer count; then a
  // step feeding already recorded today. Demo mode never auto-feeds today from the script:
  // on stage, today's 10k is walked live (long-press). Past days still backfill on skip.
  const pedometerStepsToday =
    stepMode === 'pedometer' && todaySteps !== null && todaySteps.dayStartMs === todayStart ? todaySteps.steps : 0;
  const pantomimeStepsToday = pantomime?.dayStartMs === todayStart ? pantomime.steps : 0;
  const stepCountToday = Math.max(pantomimeStepsToday, pedometerStepsToday, stepsCheckInToday?.stepCount ?? 0);
  const progress = stepProgress(stepCountToday);
  const isDead = vitals?.lifeState === 'dead';

  function celebrate(message: string) {
    setToast(message);
    setTimeout(() => setToast(null), 2200);
  }

  useEffect(() => {
    if (!showWelcome) return;
    const timer = setTimeout(() => setShowWelcome(false), 4500);
    return () => clearTimeout(timer);
  }, [showWelcome]);

  useEffect(() => () => {
    if (pantomimeTimerRef.current) clearInterval(pantomimeTimerRef.current);
  }, []);

  // DeathWatcher (local fallback): stamp diedAt the first time vitals say dead. Idempotent.
  useEffect(() => {
    if (wishling && vitals && hasNewlyDied(wishling, vitals)) markDead();
  }, [wishling, vitals, markDead]);

  // Real pedometer: auto check-in once today's live count reaches the goal.
  const pedometerGoalMet = stepMode === 'pedometer' && pedometerStepsToday >= DAILY_STEP_GOAL;
  useEffect(() => {
    if (!pedometerGoalMet || fedToday || isDead) return;
    recordDailySteps(todayStart, pedometerStepsToday);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const timer = setTimeout(() => celebrate(`${pedometerStepsToday.toLocaleString()} steps — fed!`), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per goal crossing, not per step
  }, [pedometerGoalMet, fedToday, isDead]);

  if (!wishling || !vitals || wishling.id !== id) return <Redirect href="/" />;

  const traits = traitsForWish(wishling.wish);
  const usesSteps = wishUsesSteps(wishling.wish);
  const isStopWish = wishling.wish.intent === 'stop';
  const dayNumber = Math.floor(vitals.ageDays) + 1;

  /** On-stage pantomime: walk in place while the counter climbs to 10,000, then Pip eats. */
  const startPantomime = () => {
    if (pantomimeRunning || isDead || progress.metGoal) return;
    setPantomimeRunning(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const dayStartMs = todayStart;
    const from = stepCountToday;
    const startedAt = Date.now();
    let lastThousand = Math.floor(from / 1000);
    pantomimeTimerRef.current = setInterval(() => {
      const elapsed = Math.min(1, (Date.now() - startedAt) / PANTOMIME_DURATION_MS);
      const eased = 1 - (1 - elapsed) ** 2;
      const steps = Math.round(from + (DAILY_STEP_GOAL - from) * eased);
      setPantomime({ dayStartMs, steps });
      const thousand = Math.floor(steps / 1000);
      if (thousand > lastThousand) {
        lastThousand = thousand;
        Haptics.selectionAsync();
        Animated.sequence([
          Animated.timing(stepsPulse, { toValue: 1.06, duration: 70, useNativeDriver: true }),
          Animated.timing(stepsPulse, { toValue: 1, duration: 110, useNativeDriver: true }),
        ]).start();
      }
      if (elapsed >= 1) {
        if (pantomimeTimerRef.current) clearInterval(pantomimeTimerRef.current);
        pantomimeTimerRef.current = null;
        setPantomimeRunning(false);
        recordDailySteps(dayStartMs, DAILY_STEP_GOAL);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        celebrate(`${DAILY_STEP_GOAL.toLocaleString()} steps — ${wishling.name} ate!`);
      }
    }, PANTOMIME_TICK_MS);
  };

  const onCheckIn = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    checkIn('manual');
    celebrate(fedToday ? `Extra love for ${wishling.name}!` : `Checked in — ${wishling.name} ate!`);
  };

  const onSlip = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    reportSlip();
    celebrate(`${wishling.name} droops a little.`);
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

  const color = healthColor(vitals.health, isDead);

  const peek = (
    <>
      <View style={styles.row}>
        <Text style={[styles.lifeState, { color }]}>{LIFE_STATE_LABEL[vitals.lifeState]}</Text>
        <Text style={styles.todayChip}>{TODAY_LABEL[wishling.wish.intent][vitals.todayStatus]}</Text>
      </View>
      <Meter label="Health" value={`${Math.round(vitals.health)}`} fraction={vitals.health / 100} color={color} />
      {usesSteps && (
        <Pressable
          accessibilityRole="text"
          accessibilityLabel={`${progress.steps} of ${progress.goal} steps today`}
          delayLongPress={PANTOMIME_PRESS_MS}
          onLongPress={startPantomime}
          testID="pet-steps">
          <Animated.View style={{ transform: [{ scale: stepsPulse }] }}>
            <Meter
              label="Steps today"
              value={`${progress.steps.toLocaleString()} / ${progress.goal.toLocaleString()}`}
              fraction={progress.fraction}
              color={palette.leaf}
            />
          </Animated.View>
        </Pressable>
      )}
      {isDead ? (
        <Button
          label="Say goodbye"
          onPress={() => router.push({ pathname: '/funeral/[id]', params: { id: wishling.id } })}
          testID="pet-funeral"
        />
      ) : isStopWish ? (
        <View style={styles.buttonRow}>
          <Button label="I kept it" onPress={onCheckIn} style={styles.flex} testID="pet-check-in" />
          <Button label="I slipped" variant="secondary" onPress={onSlip} style={styles.flex} testID="pet-slip" />
        </View>
      ) : (
        <Button label={fedToday ? 'Checked in today ✓' : 'Check in'} onPress={onCheckIn} testID="pet-check-in" />
      )}
    </>
  );

  const details = (
    <>
      <Text style={styles.wish}>I wish I would {describeWish(wishling.wish)}.</Text>
      <View style={styles.statsRow}>
        <Stat label="Day" value={`${dayNumber}`} />
        <Stat label="Best streak" value={`${vitals.longestStreakDays}d`} />
        <Stat label="Times fed" value={`${vitals.timesFed}`} />
      </View>
      {SHOW_DEMO_CONTROLS && (
        <Button label="Start over (demo)" variant="ghost" onPress={onStartOver} testID="pet-start-over" />
      )}
    </>
  );

  return (
    <View style={styles.screen}>
      <PipStage condition={hungerToSceneCondition(vitals)} cameraMode={cameraMode} />

      <View pointerEvents="box-none" style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
        <View style={[styles.badge, { borderColor: traits.accentColor }]}>
          <Text style={styles.badgeName} numberOfLines={1}>
            {wishling.name}
          </Text>
          <Text style={[styles.badgeSpecies, { color: traits.accentColor }]}>{traits.speciesTitle}</Text>
        </View>
        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={cameraMode === 'yard' ? `Follow ${wishling.name}` : 'Show the whole yard'}
            onPress={() => setCameraMode((mode) => (mode === 'yard' ? 'pip' : 'yard'))}
            style={styles.smallPill}>
            <Text style={styles.smallPillLabel}>{cameraMode === 'yard' ? '🔍' : '🏡'}</Text>
          </Pressable>
          {SHOW_DEMO_CONTROLS && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip a day"
              onPress={onSkipDay}
              style={styles.smallPill}
              testID="pet-skip-day">
              <Text style={styles.smallPillLabel}>⏩</Text>
            </Pressable>
          )}
        </View>
      </View>

      {showWelcome && (
        <View pointerEvents="none" style={[styles.bubble, { top: insets.top + 74 }]}>
          <Text style={styles.bubbleLabel}>Welcome home, {wishling.name}!</Text>
        </View>
      )}

      {toast && (
        <View pointerEvents="none" style={[styles.toast, { top: insets.top + 74 }]}>
          <Text style={styles.toastLabel}>{toast}</Text>
        </View>
      )}

      <StatsSheet peek={peek} details={details} />
    </View>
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
        <View
          style={[
            styles.meterFill,
            { width: `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%`, backgroundColor: color },
          ]}
        />
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.sky },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  badge: {
    backgroundColor: palette.cream,
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingVertical: 6,
    maxWidth: 220,
  },
  badgeName: { ...titleFont, fontSize: 18, color: palette.ink },
  badgeSpecies: { fontSize: 12, fontWeight: '700' },
  topActions: { flexDirection: 'row', gap: 8 },
  smallPill: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(251,244,230,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallPillLabel: { fontSize: 18 },
  bubble: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
    shadowColor: '#3B2A1E',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  bubbleLabel: { fontSize: 17, fontWeight: '700', color: palette.ink },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(74,44,26,0.9)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  toastLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lifeState: { ...titleFont, fontSize: 22 },
  todayChip: {
    fontSize: 13,
    fontWeight: '700',
    color: palette.pillInk,
    backgroundColor: palette.pill,
    borderRadius: 10,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  meter: { gap: 6 },
  meterHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  meterLabel: { fontSize: 14, fontWeight: '600', color: palette.muted },
  meterValue: { fontSize: 14, fontWeight: '700', color: palette.ink },
  meterTrack: { height: 10, borderRadius: 5, backgroundColor: palette.line, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 5 },
  buttonRow: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  wish: { fontSize: 15, color: palette.muted, fontStyle: 'italic' },
  statsRow: { flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1,
    backgroundColor: palette.card,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: palette.line,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statValue: { ...titleFont, fontSize: 20, color: palette.ink },
  statLabel: { fontSize: 12, color: palette.muted },
});
