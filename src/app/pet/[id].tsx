import { haptics, STEP_TICK_MIN_INTERVAL_MS } from '@/services/haptics';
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
import { startOfLocalDay } from '@/domain/time';
import { lookForWish, traitsForWish } from '@/domain/traits';
import { deriveWishlingVitals, hungerToSceneCondition } from '@/domain/vitals';
import { describeWish } from '@/domain/wish';
import type { LifeState, TodayStatus, WishIntent } from '@/domain/wishling';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import { useTodaySteps } from '@/hooks/use-today-steps';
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
  const syncSteps = useWishlingStore((state) => state.syncSteps);
  const skipDays = useClockStore((state) => state.skipDays);
  const reportSlip = useWishlingStore((state) => state.reportSlip);
  const recordDailySteps = useWishlingStore((state) => state.recordDailySteps);
  const simulatedNow = useSimulatedNow();
  const todaySteps = useTodaySteps(stepMode, wishling?.createdAt ?? null, simulatedNow);
  // A manual 🔍/🏡 choice applies only to the life phase it was made in (alive or memorial).
  const [cameraChoice, setCameraChoice] = useState<{ mode: 'yard' | 'pip'; whileDead: boolean } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(welcome === '1');
  const [pantomime, setPantomime] = useState<Pantomime | null>(null);
  const [pantomimeRunning, setPantomimeRunning] = useState(false);
  const [stepsPulse] = useState(() => new Animated.Value(1));
  const pantomimeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const vitals = wishling ? deriveWishlingVitals(wishling, simulatedNow) : null;
  const todayStart = startOfLocalDay(simulatedNow);
  // "Fed today" comes from the ledger: a slip is a check-in too, but it never feeds.
  const fedToday = vitals?.todayStatus === 'fulfilled';
  const recordedStepsToday = wishling?.dailySteps?.find((record) => record.dayStartMs === todayStart)?.steps ?? 0;

  // Steps shown for today: the highest of a pantomimed walk, the live count (pedometer, or
  // the demo script's short day), and what's already recorded. On stage, today's 10k is
  // walked live with a long-press; past days still backfill from the script on skip.
  const liveStepsToday = todaySteps !== null && todaySteps.dayStartMs === todayStart ? todaySteps.steps : 0;
  const pantomimeStepsToday = pantomime?.dayStartMs === todayStart ? pantomime.steps : 0;
  const stepCountToday = Math.max(pantomimeStepsToday, liveStepsToday, recordedStepsToday);
  const pedometerStepsToday = stepMode === 'pedometer' ? liveStepsToday : 0;
  const progress = stepProgress(stepCountToday);
  const isDead = vitals?.lifeState === 'dead';

  function celebrate(message: string) {
    setToast(message);
    setTimeout(() => setToast(null), 2200);
  }

  // The memorial opens zoomed in on the headstone (after "Rest in peace", or a cold launch into
  // a dead pet); the living yard opens wide. The 🔍/🏡 toggle still works in both.
  const cameraMode: 'yard' | 'pip' =
    cameraChoice !== null && cameraChoice.whileDead === isDead ? cameraChoice.mode : isDead ? 'pip' : 'yard';

  // The welcome bubble's clock starts when the 3D yard draws its first frame, so a slow
  // cold start (seconds on device) doesn't eat the whole greeting.
  const [yardReady, setYardReady] = useState(false);
  useEffect(() => {
    if (!showWelcome || !yardReady) return;
    const timer = setTimeout(() => setShowWelcome(false), 6000);
    return () => clearTimeout(timer);
  }, [showWelcome, yardReady]);

  useEffect(() => () => {
    if (pantomimeTimerRef.current) clearInterval(pantomimeTimerRef.current);
  }, []);

  // Real pedometer: auto check-in once today's live count reaches the goal.
  const pedometerGoalMet = stepMode === 'pedometer' && pedometerStepsToday >= DAILY_STEP_GOAL;
  useEffect(() => {
    if (!pedometerGoalMet || fedToday || isDead) return;
    recordDailySteps(todayStart, pedometerStepsToday);
    void haptics.fed();
    const timer = setTimeout(() => celebrate(`${pedometerStepsToday.toLocaleString()} steps — fed!`), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per goal crossing, not per step
  }, [pedometerGoalMet, fedToday, isDead]);

  if (!wishling || !vitals || wishling.id !== id) return <Redirect href="/" />;

  const traits = traitsForWish(wishling.wish);
  const look = lookForWish(wishling.wish);
  const usesSteps = wishUsesSteps(wishling.wish);
  const isStopWish = wishling.wish.intent === 'stop';
  const dayNumber = Math.floor(vitals.ageDays) + 1;

  /** On-stage pantomime: walk in place while the counter climbs to 10,000, then Pip eats. */
  const startPantomime = () => {
    if (pantomimeRunning || isDead || progress.metGoal) return;
    setPantomimeRunning(true);
    haptics.tap();
    const dayStartMs = todayStart;
    const from = stepCountToday;
    const startedAt = Date.now();
    let lastThousand = Math.floor(from / 1000);
    let lastTickAt = 0;
    pantomimeTimerRef.current = setInterval(() => {
      const elapsed = Math.min(1, (Date.now() - startedAt) / PANTOMIME_DURATION_MS);
      const eased = 1 - (1 - elapsed) ** 2;
      const steps = Math.round(from + (DAILY_STEP_GOAL - from) * eased);
      setPantomime({ dayStartMs, steps });
      const now = Date.now();
      if (elapsed < 1 && now - lastTickAt >= STEP_TICK_MIN_INTERVAL_MS) {
        lastTickAt = now;
        haptics.stepTick();
      }
      const thousand = Math.floor(steps / 1000);
      if (thousand > lastThousand) {
        lastThousand = thousand;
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
        void haptics.fed();
        celebrate(`${DAILY_STEP_GOAL.toLocaleString()} steps — ${wishling.name} ate!`);
      }
    }, PANTOMIME_TICK_MS);
  };

  const onCheckIn = () => {
    void haptics.fed();
    checkIn('manual');
    celebrate(fedToday ? `Extra love for ${wishling.name}!` : `Checked in — ${wishling.name} ate!`);
  };

  const onSlip = () => {
    haptics.slip();
    reportSlip();
    celebrate(`${wishling.name} droops a little.`);
  };

  const onSkipDay = async () => {
    haptics.tap();
    const from = getSimulatedNow();
    skipDays(1);
    const to = getSimulatedNow();
    // Skipping is a demo control: skipped days are in the simulated future, so a real
    // pedometer has no data for them (they'd count as "missing" and change nothing).
    // Always backfill them from the demo script, whatever the step mode.
    await syncSteps(from, to, createSimulatedStepSource(createDemoStepScript(wishling.createdAt)));
  };

  const onStartOver = () => {
    useWishlingStore.getState().reset();
    useClockStore.getState().reset();
    router.replace('/');
  };

  const color = healthColor(vitals.health, isDead);

  const openFuneral = () => router.push({ pathname: '/funeral/[id]', params: { id: wishling.id } });

  const memorialPeek = (
    <>
      <Text style={[styles.lifeState, { color }]}>Rest in peace, {wishling.name}</Text>
      <Text style={styles.memorialLine}>
        {/* Same day count as the obituary (rounded age), so the two never disagree. */}
        They lived {countLabel(Math.max(1, Math.round(vitals.ageDays)), 'day')} and kept the wish{' '}
        {countLabel(vitals.timesFed, 'day')}.
      </Text>
      <Button label="Make a new wish" onPress={onStartOver} testID="pet-new-wish" />
      <Button label="Read their story" variant="secondary" onPress={openFuneral} testID="pet-funeral" />
    </>
  );

  const peek = isDead ? (
    memorialPeek
  ) : (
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
      {isStopWish ? (
        <View style={styles.buttonRow}>
          {/* Once today has slipped it's decided; a second slip or a "kept it" would mean nothing. */}
          <Button
            label="I kept it"
            onPress={onCheckIn}
            disabled={vitals.todayStatus === 'violated'}
            style={styles.flex}
            testID="pet-check-in"
          />
          <Button
            label="I slipped"
            variant="secondary"
            onPress={onSlip}
            disabled={vitals.todayStatus === 'violated'}
            style={styles.flex}
            testID="pet-slip"
          />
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
      {SHOW_DEMO_CONTROLS && !isDead && (
        <Button label="Start over (demo)" variant="ghost" onPress={onStartOver} testID="pet-start-over" />
      )}
    </>
  );

  return (
    <View style={styles.screen}>
      <PipStage
        condition={hungerToSceneCondition(vitals)}
        cameraMode={cameraMode}
        phase={isDead ? 'memorial' : 'pet'}
        look={look}
        onFps={yardReady ? undefined : () => setYardReady(true)}
      />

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
            onPress={() => setCameraChoice({ mode: cameraMode === 'yard' ? 'pip' : 'yard', whileDead: isDead })}
            style={styles.smallPill}>
            <Text style={styles.smallPillLabel}>{cameraMode === 'yard' ? '🔍' : '🏡'}</Text>
          </Pressable>
          {SHOW_DEMO_CONTROLS && !isDead && (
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

      {showWelcome && yardReady && !isDead && (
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
  memorialLine: { fontSize: 16, color: palette.muted },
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

function countLabel(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}
