import { haptics, STEP_TICK_MIN_INTERVAL_MS } from '@/services/haptics';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useYardAudio } from '@/audio/useYardAudio';
import { LiveStepsDebugPanel } from '@/components/LiveStepsDebugPanel';
import { PipStage } from '@/components/PipStage';
import { StatsSheet } from '@/components/StatsSheet';
import { GraveVeil } from '@/components/GraveVeil';
import { Button, IconBubble, NameBadge, palette, SpeechBubble, Wordmark } from '@/components/ui';
import { wishUsesSteps } from '@/domain/permissions';
import { createSimulatedStepSource, DAILY_STEP_GOAL } from '@/domain/steps';
import { createDemoStepScript, stepProgress } from '@/domain/stepSync';
import { startOfLocalDay } from '@/domain/time';
import { lookForWish, traitsForWish } from '@/domain/traits';
import { deriveWishlingVitals, hungerToSceneCondition } from '@/domain/vitals';
import { describeWish } from '@/domain/wish';
import type { LifeState, TodayStatus, WishIntent } from '@/domain/wishling';
import { useLiveSteps } from '@/hooks/use-live-steps';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import { useTodaySteps } from '@/hooks/use-today-steps';
import { getSimulatedNow, useClockStore } from '@/state/clock';
import { useDeathBeatStore } from '@/state/deathBeat';
import { useWishlingStore } from '@/state/wishling';
import { colors, DISPLAY_MAX_FONT_SCALE, radii, type } from '@/theme';

/** Time-skip and reset controls: always in dev builds, and in builds made with EXPO_PUBLIC_DEMO_CONTROLS=1. */
const SHOW_DEMO_CONTROLS = __DEV__ || process.env.EXPO_PUBLIC_DEMO_CONTROLS === '1';

/** Long-press the step counter this long to start the on-stage "walk". */
const PANTOMIME_PRESS_MS = 800;
const PANTOMIME_DURATION_MS = 5000;
const PANTOMIME_TICK_MS = 50;

/** Height reserved at the top for the "Wishling" wordmark; the badge row sits under it. */
const WORDMARK_ROW = 40;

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

/** Today chip: outlined while undecided, soft leaf when kept, soft rose when missed or slipped. */
const TODAY_CHIP_TONE: Record<TodayStatus, 'outline' | 'kept' | 'missed'> = {
  pending: 'outline',
  fulfilled: 'kept',
  violated: 'missed',
};

/** Below this health, the sheet adds a one-line nudge under the meters. */
const NUDGE_BELOW_HEALTH = 40;

function nudgeLine(name: string, intent: WishIntent, usesSteps: boolean): string {
  if (intent === 'stop') return `${name} needs a good day.`;
  return usesSteps ? `${name} needs a walk today.` : `${name} needs you today.`;
}

function healthColor(health: number, isDead: boolean): string {
  if (isDead) return palette.grey;
  if (health > 60) return palette.leaf;
  if (health > 30) return palette.amber;
  return palette.danger;
}

/** AA-contrast text colour for the life-state heading (the bar colours are too light for text). */
function healthTextColor(health: number, isDead: boolean): string {
  if (isDead) return colors.statusGoneText;
  if (health > 60) return colors.statusThrivingText;
  if (health > 30) return colors.statusHungryText;
  return colors.statusStarvingText;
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

  // Steps shown for today: the highest of a pantomimed walk, the base count (pedometer history
  // for the real day, or the demo script's short day), what's already recorded, and live
  // walking added on top. Live steps always land on the simulated day on screen, even after
  // a ⏩ skip; past days still backfill from the script on skip.
  const liveStepsToday = todaySteps !== null && todaySteps.dayStartMs === todayStart ? todaySteps.steps : 0;
  const lastLiveTickRef = useRef(0);
  const liveSteps = useLiveSteps({
    stepMode,
    enabled: wishling !== null && wishUsesSteps(wishling.wish) && vitals?.lifeState !== 'dead',
    sessionKey: todayStart,
    onStep: () => {
      const now = Date.now();
      if (now - lastLiveTickRef.current < STEP_TICK_MIN_INTERVAL_MS) return;
      lastLiveTickRef.current = now;
      haptics.liveStep();
      Animated.sequence([
        Animated.timing(stepsPulse, { toValue: 1.04, duration: 60, useNativeDriver: true }),
        Animated.timing(stepsPulse, { toValue: 1, duration: 100, useNativeDriver: true }),
      ]).start();
    },
  });
  const [showStepDebug, setShowStepDebug] = useState(false);
  // Live steps already folded into today's record (when the goal fed Pip), so they aren't added twice.
  const [liveRecorded, setLiveRecorded] = useState<{ dayStartMs: number; liveSteps: number } | null>(null);
  const liveAlreadyRecorded = liveRecorded?.dayStartMs === todayStart ? liveRecorded.liveSteps : 0;
  const liveBaseToday = Math.max(liveStepsToday, recordedStepsToday - liveAlreadyRecorded);
  const liveTotalToday = liveSteps.active ? liveBaseToday + liveSteps.steps : 0;
  const pantomimeStepsToday = pantomime?.dayStartMs === todayStart ? pantomime.steps : 0;
  const stepCountToday = Math.max(pantomimeStepsToday, liveStepsToday, recordedStepsToday, liveTotalToday);
  const pedometerStepsToday = liveTotalToday;
  const progress = stepProgress(stepCountToday);
  const isDead = vitals?.lifeState === 'dead';
  // Just died on screen: Pip stays in the yard, lying where it fell, until the dusk brings the grave.
  const isFalling = useDeathBeatStore((state) => state.fallingId !== null && state.fallingId === wishling?.id);
  // Yard sounds only while Pip is alive in the yard: silent for the fall and the grave.
  const yardAudio = useYardAudio(!!wishling && !isDead && !isFalling);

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

  // Live walking: auto check-in once today's live total reaches the goal.
  const pedometerGoalMet = liveSteps.active && pedometerStepsToday >= DAILY_STEP_GOAL;
  useEffect(() => {
    if (!pedometerGoalMet || fedToday || isDead) return;
    const dayStartMs = todayStart;
    const total = pedometerStepsToday;
    const liveAtGoal = liveSteps.steps;
    // Batched with the record so the count never shows the live steps twice, even for a frame.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot, guarded by fedToday
    setLiveRecorded({ dayStartMs, liveSteps: liveAtGoal });
    recordDailySteps(dayStartMs, total);
    void haptics.fed();
    // Not cleared on re-run: recording flips `fedToday`, which re-runs this effect at once.
    setTimeout(() => celebrate(`${total.toLocaleString()} steps — fed!`), 0);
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
  const textColor = healthTextColor(vitals.health, isDead);

  const openFuneral = () => router.push({ pathname: '/funeral/[id]', params: { id: wishling.id } });

  const memorialPeek = (
    <>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE}
        style={[styles.lifeState, styles.memorialTitle]}>
        {LIFE_STATE_LABEL.dead}
      </Text>
      <Text maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE} style={styles.memorialLine}>
        {/* Same day count as the obituary (rounded age), so the two never disagree. */}
        {wishling.name} lived {countLabel(Math.max(1, Math.round(vitals.ageDays)), 'day')}.
      </Text>
      <Button label="Read their story" variant="outline" onPress={openFuneral} testID="pet-funeral" />
      <Button label="Make a new wish" onPress={onStartOver} testID="pet-new-wish" />
    </>
  );

  const peek = isDead ? (
    memorialPeek
  ) : (
    <>
      <View style={styles.row}>
        <Text maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE} style={[styles.lifeState, { color: textColor }]}>{LIFE_STATE_LABEL[vitals.lifeState]}</Text>
        <Text
          maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE}
          style={[styles.todayChip, styles[`todayChip_${TODAY_CHIP_TONE[vitals.todayStatus]}`]]}>
          {TODAY_LABEL[wishling.wish.intent][vitals.todayStatus]}
        </Text>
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
      {vitals.health < NUDGE_BELOW_HEALTH && vitals.todayStatus !== 'fulfilled' && (
        <Text maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE} style={styles.nudge}>
          {nudgeLine(wishling.name, wishling.wish.intent, usesSteps)}
        </Text>
      )}
      {isStopWish ? (
        <View style={styles.buttonRow}>
          {/* Once today has slipped it's decided; a second slip or a "kept it" would mean nothing. */}
          <Button
            label="I kept it"
            onPress={onCheckIn}
            disabled={vitals.todayStatus === 'violated'}
            containerStyle={styles.flex}
            testID="pet-check-in"
          />
          <Button
            label="I slipped"
            variant="secondary"
            onPress={onSlip}
            disabled={vitals.todayStatus === 'violated'}
            containerStyle={styles.flex}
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
        phase={isDead && !isFalling ? 'memorial' : 'pet'}
        look={look}
        tiltEnabled={!isDead && !isFalling}
        onFps={yardReady ? undefined : () => setYardReady(true)}
        onYardEvent={!isDead && !isFalling ? yardAudio.onYardEvent : undefined}
      />

      <Wordmark style={[styles.wordmark, { top: insets.top + 2 }]} />

      <View pointerEvents="box-none" style={[styles.topBar, { paddingTop: insets.top + WORDMARK_ROW + 4 }]}>
        <Pressable
          disabled={!__DEV__}
          onLongPress={() => setShowStepDebug((shown) => !shown)}
          accessible={false}>
          <NameBadge
            name={wishling.name}
            species={traits.speciesTitle}
            accentColor={isDead ? colors.statusGoneText : traits.accentColor}
          />
        </Pressable>
        <View style={styles.topActions}>
          <IconBubble
            symbol={cameraMode === 'yard' ? 'magnifyingglass' : 'house.fill'}
            glyph={cameraMode === 'yard' ? '🔍' : '🏡'}
            accessibilityLabel={cameraMode === 'yard' ? `Follow ${wishling.name}` : 'Show the whole yard'}
            onPress={() => setCameraChoice({ mode: cameraMode === 'yard' ? 'pip' : 'yard', whileDead: isDead })}
          />
          {SHOW_DEMO_CONTROLS && !isDead && (
            <IconBubble symbol="forward.fill" glyph="⏩" accessibilityLabel="Skip a day" onPress={onSkipDay} testID="pet-skip-day" />
          )}
        </View>
      </View>

      {showWelcome && yardReady && !isDead && !toast && (
        <SpeechBubble text={`Welcome home, ${wishling.name}!`} style={[styles.bubble, { top: insets.top + WORDMARK_ROW + 80 }]} />
      )}

      {toast && <SpeechBubble key={toast} text={toast} style={[styles.bubble, { top: insets.top + WORDMARK_ROW + 80 }]} />}

      {__DEV__ && showStepDebug && (
        <LiveStepsDebugPanel
          debug={liveSteps.debug}
          stepMode={stepMode}
          shownDayStartMs={todayStart}
          baseSteps={liveBaseToday}
          liveSteps={liveSteps.steps}
          style={{ top: insets.top + WORDMARK_ROW + 80 }}
        />
      )}

      <StatsSheet peek={peek} details={details} />
      <GraveVeil />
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
      <Text maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE} style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  memorialLine: { ...type.subtitle, color: colors.inkSoft, textAlign: 'center', marginTop: -6, marginBottom: 4 },
  memorialTitle: { ...type.title, fontSize: 44, lineHeight: 50, color: colors.ink, textAlign: 'center' },
  wordmark: { position: 'absolute' },
  nudge: { ...type.subtitle, color: colors.inkSoft, textAlign: 'center' },
  screen: { flex: 1, backgroundColor: colors.sky },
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
  topActions: { flexDirection: 'row', gap: 10 },
  bubble: { position: 'absolute', alignSelf: 'center', maxWidth: '86%' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  lifeState: { ...type.title, fontSize: 32, lineHeight: 38, flexShrink: 1 },
  todayChip: {
    ...type.chip,
    fontSize: 15,
    color: colors.ink,
    borderRadius: radii.pill,
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  todayChip_outline: { borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface },
  todayChip_kept: { backgroundColor: colors.chipKept },
  todayChip_missed: { backgroundColor: colors.chipMissed },
  meter: { gap: 6 },
  meterHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  meterLabel: { ...type.label, fontSize: 17, color: colors.ink },
  meterValue: { ...type.label, fontFamily: type.stat.fontFamily, fontSize: 17, color: colors.ink },
  meterTrack: {
    height: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.line,
    overflow: 'hidden',
  },
  meterFill: { height: '100%', borderRadius: radii.pill },
  buttonRow: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  wish: { ...type.body, color: colors.inkMuted, fontStyle: 'italic' },
  statsRow: { flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.control,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 4,
    borderBottomColor: colors.secondaryDeep,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statValue: { ...type.stat, color: colors.ink },
  statLabel: { ...type.small, color: colors.inkMuted },
});

function countLabel(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}
