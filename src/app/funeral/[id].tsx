import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GazetteShareButton } from '@/components/gazette/GazetteShareButton';
import { Button } from '@/components/ui';
import { templateObituary, type ObituaryFacts } from '@/domain/obituary';
import type { Wishling } from '@/domain/wishling';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import type { ObituaryText } from '@/services/eulogy';
import { ensureObituary, obituaryFactsFor } from '@/services/obituary';
import { useClockStore } from '@/state/clock';
import { useWishlingStore } from '@/state/wishling';

const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });
const newsprint = { paper: '#F3EDE0', ink: '#1F1B16', faded: '#6B6257', rule: '#2B2620', photo: '#E2D8C5' };

/**
 * The whole page uses one serif and three text styles: bold headings (masthead and headline),
 * regular body, and small faded meta for everything secondary.
 */
const gazetteType = {
  heading: { fontFamily: SERIF, fontWeight: '700', color: newsprint.ink, textAlign: 'center' },
  body: { fontFamily: SERIF, fontSize: 17, lineHeight: 25, color: newsprint.ink },
  meta: { fontFamily: SERIF, fontSize: 13, lineHeight: 18, color: newsprint.faded },
} satisfies Record<string, TextStyle>;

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

/** Reveals text a few characters at a time, like it's coming off the press. Tap to finish. */
function useTypewriter(text: string | null): { shown: string; finish: () => void } {
  const [progress, setProgress] = useState<{ source: string | null; count: number }>({ source: null, count: 0 });
  useEffect(() => {
    if (!text) return;
    const step = Math.max(1, Math.ceil(text.length / 200));
    const interval = setInterval(() => {
      setProgress((previous) => {
        const count = Math.min(text.length, (previous.source === text ? previous.count : 0) + step);
        if (count >= text.length) clearInterval(interval);
        return { source: text, count };
      });
    }, 30);
    return () => clearInterval(interval);
  }, [text]);
  const count = progress.source === text ? progress.count : 0;
  return { shown: text ? text.slice(0, count) : '', finish: () => setProgress({ source: text, count: text?.length ?? 0 }) };
}

function formatEditionDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

function plural(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

function formatStoneDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** A newspaper "photo" of the grave: drawn in Views, sepia, static so it's instant (no 3D cold start). */
function Gravestone({ name, bornAt, diedAt }: { name: string; bornAt: number; diedAt: number }) {
  return (
    <View style={styles.photoFrame}>
      <View style={styles.photo} accessibilityLabel={`Gravestone of ${name}`}>
        <View style={styles.stone}>
          <Text style={styles.stoneRip}>RIP</Text>
          <Text style={styles.stoneName} numberOfLines={1} adjustsFontSizeToFit>
            {name}
          </Text>
          <Text style={styles.stoneDates}>
            {formatStoneDate(bornAt)} –{'\n'}
            {formatStoneDate(diedAt)}
          </Text>
        </View>
        <View style={styles.sprout}>
          <View style={[styles.sproutLeaf, styles.sproutLeafLeft]} />
          <View style={[styles.sproutLeaf, styles.sproutLeafRight]} />
          <View style={styles.sproutStem} />
        </View>
        <View style={styles.grass}>
          {[-14, 10, -6, 16, -10, 8, -16, 12, -4, 14, -12, 6].map((tilt, index) => (
            <View key={index} style={[styles.blade, { transform: [{ rotate: `${tilt}deg` }] }]} />
          ))}
        </View>
      </View>
      <Text style={styles.caption}>Here lies {name}. The grass misses them already.</Text>
    </View>
  );
}

export default function FuneralScreen() {
  const wishling = useWishlingStore((state) => state.wishling);
  const simulatedNow = useSimulatedNow();
  const { obituary, facts } = useObituary(wishling, simulatedNow);
  const { shown, finish } = useTypewriter(obituary?.text ?? null);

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
  const typing = obituary !== null && shown.length < obituary.text.length;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.doubleRule} />
        <Text style={styles.masthead} accessibilityRole="header">
          The Backyard Gazette
        </Text>
        <View style={styles.doubleRule} />
        <Text style={styles.dateline}>
          {formatEditionDate(facts.diedAt)} · Vol. 1, No. {facts.daysLived} · Price: one kept promise
        </Text>

        <Text style={styles.section}>Obituaries</Text>
        <Text style={styles.headline}>{templateObituary(facts).headline}</Text>

        <Gravestone name={facts.name} bornAt={facts.bornAt} diedAt={facts.diedAt} />

        <View style={styles.stats}>
          <Stat value={plural(facts.daysLived, 'day')} label="lived" />
          <Stat value={plural(facts.daysKept, 'day')} label="wish kept" />
          <Stat value={plural(facts.bestStreakDays, 'day')} label="best streak" />
        </View>
        <Text style={styles.wishLine}>Hatched from the wish “I wish I would {facts.wishText}.”</Text>

        <Pressable onPress={finish} accessibilityHint="Shows the whole obituary">
          {obituary === null ? (
            <View style={styles.pressing}>
              <ActivityIndicator color={newsprint.faded} />
              <Text style={styles.pressingLabel}>Stop the presses…</Text>
            </View>
          ) : (
            <Text style={styles.body} testID="funeral-obituary">
              {shown}
              {typing ? '▍' : ''}
            </Text>
          )}
        </Pressable>

        {obituary?.source === 'ai' && !typing && <Text style={styles.badge}>✨ written on-device</Text>}
        {!typing && obituary !== null && <Text style={styles.service}>{service}</Text>}

        <View style={styles.actions}>
          <Button label="Rest in peace" onPress={restInPeace} testID="funeral-rip" />
          <GazetteShareButton facts={facts} headline={templateObituary(facts).headline} obituaryText={obituary?.text ?? null} />
          <Button label="Make a new wish" variant="secondary" onPress={makeNewWish} testID="funeral-new-wish" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: newsprint.paper },
  page: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 32, gap: 12 },
  doubleRule: { borderTopWidth: 3, borderBottomWidth: 1, borderColor: newsprint.rule, height: 6 },
  masthead: { ...gazetteType.heading, fontSize: 30 },
  dateline: { ...gazetteType.meta, textAlign: 'center' },
  section: {
    ...gazetteType.meta,
    textAlign: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: newsprint.rule,
    paddingBottom: 6,
    marginTop: 6,
  },
  headline: { ...gazetteType.heading, fontSize: 24, lineHeight: 30 },
  photoFrame: { alignItems: 'center', gap: 6 },
  photo: {
    width: 220,
    height: 170,
    backgroundColor: newsprint.photo,
    borderWidth: 1,
    borderColor: newsprint.rule,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  stone: {
    width: 112,
    height: 128,
    marginBottom: -4,
    borderTopLeftRadius: 56,
    borderTopRightRadius: 56,
    backgroundColor: '#9C978D',
    borderWidth: 2,
    borderColor: '#6F6A61',
    alignItems: 'center',
    paddingTop: 22,
    paddingHorizontal: 8,
    gap: 3,
  },
  stoneRip: { fontFamily: SERIF, fontSize: 20, fontWeight: '700', color: '#3F3A33' },
  stoneName: { fontFamily: SERIF, fontSize: 15, fontWeight: '700', color: '#2E2A25', maxWidth: 96 },
  stoneDates: { fontFamily: SERIF, fontSize: 9, lineHeight: 12, color: '#3F3A33', textAlign: 'center' },
  sprout: { position: 'absolute', bottom: 16, left: 152, width: 24, height: 30, alignItems: 'center' },
  sproutStem: { position: 'absolute', bottom: 0, width: 3, height: 16, borderRadius: 2, backgroundColor: '#5E6E48' },
  sproutLeaf: { position: 'absolute', top: 0, width: 11, height: 18, borderRadius: 8, backgroundColor: '#7E8B67' },
  sproutLeafLeft: { left: 2, transform: [{ rotate: '-35deg' }] },
  sproutLeafRight: { right: 2, transform: [{ rotate: '35deg' }] },
  grass: {
    width: '100%',
    height: 18,
    backgroundColor: '#8C946F',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
  },
  blade: { width: 4, height: 12, marginTop: -8, borderRadius: 2, backgroundColor: '#76805A' },
  caption: { ...gazetteType.meta, fontStyle: 'italic' },
  stats: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: newsprint.rule,
    paddingVertical: 8,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: gazetteType.body,
  statLabel: gazetteType.meta,
  wishLine: { ...gazetteType.body, textAlign: 'center' },
  body: { ...gazetteType.body, minHeight: 130 },
  pressing: { minHeight: 130, alignItems: 'center', justifyContent: 'center', gap: 8 },
  pressingLabel: gazetteType.meta,
  badge: { ...gazetteType.meta, alignSelf: 'flex-start', borderWidth: StyleSheet.hairlineWidth, borderColor: newsprint.faded, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  service: gazetteType.meta,
  actions: { gap: 10, marginTop: 10 },
});
