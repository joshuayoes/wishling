import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import type { StepMode } from '@/domain/stepSync';
import type { LiveStepsDebug } from '@/hooks/use-live-steps';

const flag = (value: boolean | null) => (value === null ? '…' : value ? 'yes' : 'no');

/** Dev-only readout for checking live step counting on a real phone. Long-press the name badge. */
export function LiveStepsDebugPanel({
  debug,
  stepMode,
  shownDayStartMs,
  baseSteps,
  liveSteps,
  style,
}: {
  debug: LiveStepsDebug;
  stepMode: StepMode | null;
  shownDayStartMs: number;
  baseSteps: number;
  liveSteps: number;
  style?: StyleProp<ViewStyle>;
}) {
  const lines = [
    `mode: ${stepMode ?? 'none'} · listening: ${flag(debug.listening)}`,
    `motion granted: ${flag(debug.motionGranted)}`,
    `accel avail: ${flag(debug.accelerometerAvailable)} · pedo avail: ${flag(debug.pedometerAvailable)}`,
    `accel steps: ${debug.accelerometerSteps} · pedo steps: ${debug.pedometerSteps}`,
    `base ${baseSteps} + live ${liveSteps}`,
    `shown day: ${new Date(shownDayStartMs).toDateString()}`,
  ];
  return (
    <View pointerEvents="none" style={[styles.panel, style]}>
      {lines.map((line) => (
        <Text key={line} style={styles.line}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 12,
    right: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  line: { color: '#fff', fontFamily: 'Menlo', fontSize: 11, lineHeight: 16 },
});
