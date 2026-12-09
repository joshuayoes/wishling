import { router } from 'expo-router';
import { Pedometer } from 'expo-sensors';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, palette, SetupCard } from '@/components/ui';
import { type EvidenceSource, evidenceSourcesForWish } from '@/domain/permissions';
import type { StepMode } from '@/domain/stepSync';
import { describeWish } from '@/domain/wish';
import { useSetupDraftStore } from '@/state/setupDraft';
import { useWishlingStore } from '@/state/wishling';

type RowStatus = 'idle' | 'asking' | 'allowed' | 'unavailable' | 'denied' | 'soon' | 'always';

type EvidenceCopy = { icon: string; title: string; body: string };

const EVIDENCE_COPY: Record<EvidenceSource, EvidenceCopy> = {
  motion: { icon: '🚶', title: 'Motion & steps', body: 'Count steps during walks.' },
  location: { icon: '📍', title: 'Location', body: 'Recognize park visits while using the app.' },
  photo: { icon: '📷', title: 'Photos', body: 'Snap a photo as proof when you check in.' },
  manual: { icon: '✋', title: 'Check in by hand', body: 'Tap your Wishling to say you did it.' },
};

const STATUS_LABEL: Partial<Record<RowStatus, string>> = {
  asking: '…',
  allowed: 'Allowed ✓',
  unavailable: 'Demo steps',
  denied: 'Declined',
  soon: 'Coming soon',
  always: 'Always on',
};

function connectTitle(sources: Array<EvidenceSource>): string {
  if (sources.includes('motion')) return 'Connect your walk';
  if (sources.includes('location')) return 'Connect your outings';
  if (sources.includes('photo')) return 'Connect your camera';
  return "How you'll check in";
}

/** Step 2 (mockup 02): ask only for the permissions this wish needs. */
export default function ConnectScreen() {
  const intent = useSetupDraftStore((state) => state.intent);
  const goal = useSetupDraftStore((state) => state.goal);
  const setStepMode = useWishlingStore((state) => state.setStepMode);
  const sources = evidenceSourcesForWish({ intent, goal });
  const [statuses, setStatuses] = useState<Partial<Record<EvidenceSource, RowStatus>>>({ manual: 'always' });

  const setStatus = (source: EvidenceSource, status: RowStatus) =>
    setStatuses((current) => ({ ...current, [source]: status }));

  const allow = async (source: EvidenceSource) => {
    if (source !== 'motion') return setStatus(source, 'soon');
    setStatus('motion', 'asking');
    try {
      const available = await Pedometer.isAvailableAsync();
      if (!available) return setStatus('motion', 'unavailable');
      const permission = await Pedometer.requestPermissionsAsync();
      setStatus('motion', permission.granted ? 'allowed' : 'denied');
    } catch {
      setStatus('motion', 'unavailable');
    }
  };

  const continueWith = (mode: StepMode) => {
    setStepMode(mode);
    router.push('/setup/name');
  };

  return (
    <SetupCard
      step={2}
      title={connectTitle(sources)}
      subtitle={`For “${describeWish({ intent, goal })}.”`}
      footer={
        <>
          <Button
            label="Continue"
            onPress={() => continueWith(statuses.motion === 'allowed' ? 'pedometer' : 'demo')}
            testID="connect-continue"
          />
          <Button label="Skip for now" variant="ghost" onPress={() => continueWith('demo')} testID="connect-skip" />
        </>
      }>
      {sources.map((source) => {
        const copy = EVIDENCE_COPY[source];
        const status = statuses[source] ?? 'idle';
        const statusLabel = STATUS_LABEL[status];
        return (
          <View key={source} style={styles.row} testID={`evidence-${source}`}>
            <View style={styles.icon}>
              <Text style={styles.iconGlyph}>{copy.icon}</Text>
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{copy.title}</Text>
              <Text style={styles.rowBody}>{copy.body}</Text>
            </View>
            {status === 'idle' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => allow(source)}
                style={({ pressed }) => [styles.allow, pressed && { opacity: 0.7 }]}
                testID={`allow-${source}`}>
                <Text style={styles.allowLabel}>Allow</Text>
              </Pressable>
            ) : (
              <Text style={[styles.status, status === 'allowed' && styles.statusAllowed]}>{statusLabel}</Text>
            )}
          </View>
        );
      })}
    </SetupCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: palette.card,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: palette.line,
    padding: 12,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlyph: { fontSize: 20 },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: '700', color: palette.ink },
  rowBody: { fontSize: 13, lineHeight: 18, color: palette.muted },
  allow: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: palette.line,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: '#FFFFFF',
  },
  allowLabel: { fontSize: 14, fontWeight: '700', color: palette.ink },
  status: { fontSize: 13, fontWeight: '700', color: palette.muted },
  statusAllowed: { color: palette.accent },
});
