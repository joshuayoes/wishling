import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GazetteShareCard } from '@/components/gazette/GazetteShareCard';
import { templateObituary, type ObituaryFacts } from '@/domain/obituary';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import { canShareGazetteImage } from '@/services/gazetteShare';
import { obituaryFactsFor } from '@/services/obituary';
import { useWishlingStore } from '@/state/wishling';

const DAY_MS = 86_400_000;

const SAMPLE_FACTS: ObituaryFacts = {
  name: 'Pip',
  speciesTitle: 'Trail Sprout',
  wishText: 'walk 10,000 steps a day',
  bornAt: Date.UTC(2026, 11, 6, 15),
  diedAt: Date.UTC(2026, 11, 6, 15) + 3 * DAY_MS,
  daysLived: 3,
  daysKept: 1,
  daysBroken: 2,
  bestStreakDays: 1,
  causeOfDeath: 'a sedentary week',
};

/**
 * Dev-only: the Gazette share card exactly as it will be captured (1080×1350 at 3×), for checking
 * the layout on builds that can't capture yet. Open with wishling://share-card-preview.
 */
export default function ShareCardPreviewScreen() {
  const wishling = useWishlingStore((state) => state.wishling);
  const simulatedNow = useSimulatedNow();
  if (!__DEV__) return <Redirect href="/" />;

  const facts = wishling ? obituaryFactsFor(wishling, simulatedNow) : SAMPLE_FACTS;
  const template = templateObituary(facts);
  const obituaryText = wishling?.eulogy ?? [...template.body, template.survivedBy].join(' ');

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.note}>
          Share card preview · {canShareGazetteImage() ? 'capture module present' : 'no capture module in this build'}
        </Text>
        <GazetteShareCard facts={facts} headline={template.headline} obituaryText={obituaryText} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#3A352E' },
  content: { alignItems: 'center', gap: 12, paddingVertical: 16 },
  note: { color: '#F3EDE0', fontSize: 13 },
});
