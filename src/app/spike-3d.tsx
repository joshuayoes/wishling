import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PipStage } from '@/components/PipStage';
import { lookForWish } from '@/domain/traits';
import type { PipCondition, SceneCameraMode } from '@/scene/pipCondition';

type ConditionPreset = { label: string; condition: PipCondition };

const PRESETS: Array<ConditionPreset> = [
  { label: 'Thriving', condition: { hunger: 0, isDead: false } },
  { label: 'Hungry', condition: { hunger: 0.3, isDead: false } },
  { label: 'Starving', condition: { hunger: 0.7, isDead: false } },
  { label: 'Dying', condition: { hunger: 0.85, isDead: false } },
  { label: 'Dead', condition: { hunger: 1, isDead: true } },
];

const WILT_DURATION_MS = 8000;

/**
 * Spike-only: scrub Pip's condition and measure FPS. Not part of the app.
 * `?wish=<goal text>` previews that wish's look, e.g. wishling://spike-3d?wish=jog%20every%20morning
 */
export default function Spike3dScreen() {
  const insets = useSafeAreaInsets();
  const { wish } = useLocalSearchParams<{ wish?: string }>();
  const look = wish ? lookForWish({ intent: 'start', goal: wish }) : undefined;
  const [condition, setCondition] = useState<PipCondition>({ hunger: 0, isDead: false });
  const [activeLabel, setActiveLabel] = useState('Thriving');
  const [cameraMode, setCameraMode] = useState<SceneCameraMode>('pip');
  const [framesPerSecond, setFramesPerSecond] = useState<number | null>(null);
  const wiltTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopWilt = () => {
    if (wiltTimerRef.current) clearInterval(wiltTimerRef.current);
    wiltTimerRef.current = null;
  };
  useEffect(() => stopWilt, []);

  const applyPreset = (preset: ConditionPreset) => {
    stopWilt();
    setCondition({ ...preset.condition });
    setActiveLabel(preset.label);
  };

  const startWilt = () => {
    stopWilt();
    const startedAt = Date.now();
    setCondition({ hunger: 0, isDead: false });
    setActiveLabel('Wilting…');
    wiltTimerRef.current = setInterval(() => {
      const progress = (Date.now() - startedAt) / WILT_DURATION_MS;
      if (progress >= 1) {
        stopWilt();
        setCondition({ hunger: 1, isDead: true });
        setActiveLabel('Dead');
        return;
      }
      setCondition({ hunger: progress, isDead: false });
    }, 100);
  };

  return (
    <View style={styles.screen}>
      <PipStage look={look} condition={condition} cameraMode={cameraMode} onFps={setFramesPerSecond} showHud />
      <View style={[styles.panel, { paddingBottom: insets.bottom + 72 }]} pointerEvents="box-none">
        <Text style={styles.readout}>
          {activeLabel} · {framesPerSecond ?? '—'} fps · camera: {cameraMode}
        </Text>
        <View style={styles.row}>
          {PRESETS.map((preset) => (
            <Pressable key={preset.label} style={styles.chip} onPress={() => applyPreset(preset)}>
              <Text style={styles.chipText}>{preset.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.row}>
          <Pressable style={[styles.chip, styles.primary]} onPress={startWilt}>
            <Text style={[styles.chipText, styles.primaryText]}>▶︎ Wilt (8s)</Text>
          </Pressable>
          <Pressable
            style={styles.chip}
            onPress={() => setCameraMode((mode) => (mode === 'pip' ? 'yard' : 'pip'))}>
            <Text style={styles.chipText}>Camera: {cameraMode === 'pip' ? 'show yard' : 'follow Pip'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#7fb7ff' },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, gap: 8 },
  readout: {
    alignSelf: 'center',
    color: '#fff',
    fontWeight: '700',
    backgroundColor: '#0008',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  chip: { backgroundColor: '#fffdf5ee', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14 },
  chipText: { fontWeight: '700', color: '#243e32' },
  primary: { backgroundColor: '#345c42' },
  primaryText: { color: '#fffef5' },
});
