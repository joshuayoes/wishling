import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GazetteShareButton } from '@/components/gazette/GazetteShareButton';
import { GravePhoto } from '@/components/gazette/GravePhoto';
import { gazetteType, newsprint } from '@/components/gazette/newsprint';
import { Button } from '@/components/ui';
import { colors } from '@/theme';
import { templateObituary, type ObituaryFacts } from '@/domain/obituary';
import type { Wishling } from '@/domain/wishling';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import type { ObituaryText } from '@/services/eulogy';
import { ensureObituary, obituaryFactsFor } from '@/services/obituary';
import { useClockStore } from '@/state/clock';
import { useWishlingStore } from '@/state/wishling';


/** Funny obituary: on-device text when we have it, otherwise the template rendered from today's facts. */
function useObituary(wishling: Wishling | null, simulatedNow: number): { obituary: ObituaryText | null; facts: ObituaryFacts | null } {
  const facts = useMemo(() => (wishling ? obituaryFactsFor(wishling, simulatedNow) : null), [wishling, simulatedNow]);
  const [written, setWritten] = useState<ObituaryText | null>(null);

  useEffect(() => {
    if (!wishling) return;
    let cancelled = false;
    void ensureObituary(wishling, simulatedNow).then((result) => {
      if (!cancelled) setWritten(result);
    });
    return () => {
      cancelled = true;
    };
    // Generate once per pet; later clock ticks shouldn't restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wishling?.id]);

  if (!facts) return { obituary: null, facts: null };
  const onDeviceText = written?.source === 'ai' ? written.text : wishling?.eulogySource === 'onDevice' ? wishling.eulogy : null;
  if (onDeviceText) return { obituary: { text: onDeviceText, source: 'ai' }, facts };
  if (!written && wishling?.eulogy === null) return { obituary: null, facts };
  // Template: always re-rendered from current facts so the numbers are never stale.
  const template = templateObituary(facts);
  return { obituary: { text: [...template.body, template.survivedBy].join(' '), source: 'template' }, facts };
}

function formatEditionDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

/** The section flag: a green ribbon with a notched tail, like the mockup's "Obituaries". */
function SectionRibbon({ label }: { label: string }) {
  return (
    <View style={styles.ribbonRow} accessibilityRole="header">
      <View style={styles.ribbon}>
        <Text style={styles.ribbonLabel}>{label}</Text>
      </View>
      <View style={styles.ribbonNotch} />
    </View>
  );
}

/** A newspaper "photo" of the grave: drawn in Views, static so it's instant (no 3D cold start). */
function Gravestone({ name, bornAt, diedAt }: { name: string; bornAt: number; diedAt: number }) {
  return (
    <View style={styles.photoFrame}>
      <GravePhoto name={name} bornAt={bornAt} diedAt={diedAt} />
      <Text style={styles.caption}>Here lies {name}. The grass misses them already.</Text>
    </View>
  );
}

export default function FuneralScreen() {
  const wishling = useWishlingStore((state) => state.wishling);
  const simulatedNow = useSimulatedNow();
  const { obituary, facts } = useObituary(wishling, simulatedNow);
  const reduceMotion = useReducedMotion();

  const restInPeace = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const makeNewWish = () => {
    router.dismissAll();
    router.replace('/setup/wish');
    useWishlingStore.getState().reset();
    useClockStore.getState().reset();
  };

  if (!wishling || !facts) {
    return (
      <SafeAreaView style={styles.screen}>
        <Text style={styles.masthead}>The Backyard Gazette</Text>
        <Text style={styles.dateline}>This edition has already gone to print.</Text>
        <Button label="Back to the yard" onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  const service = templateObituary(facts).service;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.masthead} accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1}>
          The Backyard Gazette
        </Text>
        <View style={styles.dateRow}>
          <View style={styles.dateRule} />
          <Text style={styles.dateline}>{formatEditionDate(facts.diedAt)}</Text>
          <View style={styles.dateRule} />
        </View>

        <SectionRibbon label="Obituaries" />
        <Text style={styles.headline}>{templateObituary(facts).headline}</Text>

        <Gravestone name={facts.name} bornAt={facts.bornAt} diedAt={facts.diedAt} />

        <Text style={styles.body}>Hatched from the wish “I wish I would {facts.wishText}.”</Text>

        {obituary === null ? (
          <View style={styles.pressing}>
            <ActivityIndicator color={newsprint.faded} />
            <Text style={styles.pressingLabel}>Stop the presses…</Text>
          </View>
        ) : (
          <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(200)}>
            <Text style={styles.obituary} testID="funeral-obituary">
              {obituary.text}
            </Text>
          </Animated.View>
        )}


        <View style={styles.stats}>
          <Stat value={facts.daysLived} label="Days lived" />
          <Stat value={facts.daysKept} label="Wish kept" />
          <Stat value={facts.bestStreakDays} label="Best streak" />
        </View>

        {obituary !== null && <Text style={styles.service}>{service}</Text>}
        <Text style={styles.service}>
          Vol. 1, No. {facts.daysLived} · Price: one kept promise
        </Text>

        <View style={styles.actions}>
          <Button label="Rest in peace" onPress={restInPeace} testID="funeral-rip" />
          <GazetteShareButton facts={facts} headline={templateObituary(facts).headline} obituaryText={obituary?.text ?? null} />
          <Button label="Make a new wish" variant="ghost" onPress={makeNewWish} testID="funeral-new-wish" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: newsprint.paper },
  page: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 32, gap: 12 },
  masthead: { ...gazetteType.heading, fontSize: 38, lineHeight: 44 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -4 },
  dateRule: { flex: 1, height: 6, borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: newsprint.rule },
  dateline: { ...gazetteType.meta, color: newsprint.ink, textAlign: 'center' },
  ribbonRow: { flexDirection: 'row', alignSelf: 'flex-start', marginTop: 6 },
  ribbon: { backgroundColor: colors.primary, paddingLeft: 14, paddingRight: 8, paddingVertical: 4, justifyContent: 'center' },
  ribbonLabel: { ...gazetteType.body, color: '#FFFFFF' },
  // A cream triangle bitten out of the ribbon's tail: zero-size box, two transparent borders.
  ribbonNotch: {
    width: 0,
    height: 0,
    borderTopWidth: 16.5,
    borderBottomWidth: 16.5,
    borderRightWidth: 12,
    borderTopColor: colors.primary,
    borderBottomColor: colors.primary,
    borderRightColor: 'transparent',
  },
  headline: { ...gazetteType.heading, fontSize: 28, lineHeight: 34, textAlign: 'left', marginTop: -2 },
  photoFrame: { gap: 6 },
  caption: { ...gazetteType.meta, color: newsprint.ink, fontStyle: 'italic', textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 10, marginTop: 4 },
  stat: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: newsprint.box,
    borderRadius: 14,
    paddingVertical: 8,
  },
  statValue: { ...gazetteType.heading, fontSize: 28, lineHeight: 34 },
  statLabel: { ...gazetteType.meta, color: newsprint.ink },
  body: gazetteType.body,
  obituary: { ...gazetteType.body, minHeight: 130 },
  pressing: { minHeight: 130, alignItems: 'center', justifyContent: 'center', gap: 8 },
  pressingLabel: gazetteType.meta,
  service: { ...gazetteType.meta, textAlign: 'center' },
  actions: { gap: 10, marginTop: 10 },
});
