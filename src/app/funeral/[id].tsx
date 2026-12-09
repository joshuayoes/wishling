import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { colors } from '@/theme';
import { templateObituary, type ObituaryFacts } from '@/domain/obituary';
import type { Wishling } from '@/domain/wishling';
import { useSimulatedNow } from '@/hooks/use-simulated-now';
import type { ObituaryText } from '@/services/eulogy';
import { ensureObituary, obituaryFactsFor } from '@/services/obituary';
import { useClockStore } from '@/state/clock';
import { useWishlingStore } from '@/state/wishling';

const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });
/** Warm newsprint in the app's browns (mockup A): cream paper, dark-brown ink, brown rules. */
const newsprint = { paper: '#F7F0E1', ink: '#3A2418', faded: '#6B5646', rule: '#4A2C1A', box: '#D9CBB2' };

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

function formatStoneDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** A newspaper "photo" of the grave: drawn in Views, static so it's instant (no 3D cold start). */
function Gravestone({ name, bornAt, diedAt }: { name: string; bornAt: number; diedAt: number }) {
  return (
    <View style={styles.photoFrame}>
      <View style={styles.photo} accessibilityLabel={`Gravestone of ${name}`}>
        <View style={styles.sky} />
        <View style={[styles.hill, styles.hillBack]} />
        <View style={[styles.hill, styles.hillFront]} />
        <View style={styles.lawn} />
        {[18, 72, 236, 286].map((left, index) => (
          <View key={left} style={[styles.flower, { left: `${left / 3.2}%`, bottom: 10 + (index % 2) * 10 }]}>
            <View style={styles.flowerHeart} />
          </View>
        ))}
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

        <Pressable onPress={finish} accessibilityHint="Shows the whole obituary">
          {obituary === null ? (
            <View style={styles.pressing}>
              <ActivityIndicator color={newsprint.faded} />
              <Text style={styles.pressingLabel}>Stop the presses…</Text>
            </View>
          ) : (
            <Text style={styles.obituary} testID="funeral-obituary">
              {shown}
              {typing ? '▍' : ''}
            </Text>
          )}
        </Pressable>

        {obituary?.source === 'ai' && !typing && <Text style={styles.badge}>✨ written on-device</Text>}

        <View style={styles.stats}>
          <Stat value={facts.daysLived} label="Days lived" />
          <Stat value={facts.daysKept} label="Wish kept" />
          <Stat value={facts.bestStreakDays} label="Best streak" />
        </View>

        {!typing && obituary !== null && <Text style={styles.service}>{service}</Text>}
        <Text style={styles.service}>
          Vol. 1, No. {facts.daysLived} · Price: one kept promise
        </Text>

        <View style={styles.actions}>
          <Button label="Rest in peace" onPress={restInPeace} testID="funeral-rip" />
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
  photo: {
    width: '100%',
    aspectRatio: 1.6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: newsprint.box,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    backgroundColor: '#BFE0F5',
  },
  sky: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#BFE0F5' },
  // Hills are circles stretched wide, so their tops read as gentle curves.
  hill: { position: 'absolute', width: 260, height: 260, borderRadius: 130 },
  hillBack: { left: -70, bottom: -110, transform: [{ scaleX: 1.9 }], backgroundColor: '#A3CC7E' },
  hillFront: { right: -90, bottom: -140, transform: [{ scaleX: 2.1 }], backgroundColor: '#8EBF66' },
  lawn: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '34%', backgroundColor: '#78AE52' },
  flower: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  flowerHeart: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#F2C14E' },
  stone: {
    width: 118,
    height: 136,
    marginBottom: 14,
    borderTopLeftRadius: 59,
    borderTopRightRadius: 59,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    backgroundColor: '#B9B3A9',
    borderWidth: 2,
    borderColor: '#8B857B',
    alignItems: 'center',
    paddingTop: 24,
    paddingHorizontal: 8,
    gap: 3,
  },
  stoneRip: { fontFamily: SERIF, fontSize: 20, fontWeight: '700', color: '#3F3A33' },
  stoneName: { fontFamily: SERIF, fontSize: 15, fontWeight: '700', color: '#2E2A25', maxWidth: 96 },
  stoneDates: { fontFamily: SERIF, fontSize: 9, lineHeight: 12, color: '#3F3A33', textAlign: 'center' },
  sprout: { position: 'absolute', bottom: 14, left: '62%', width: 24, height: 30, alignItems: 'center' },
  sproutStem: { position: 'absolute', bottom: 0, width: 3, height: 16, borderRadius: 2, backgroundColor: '#3F7A2E' },
  sproutLeaf: { position: 'absolute', top: 0, width: 11, height: 18, borderRadius: 8, backgroundColor: '#5E9B4A' },
  sproutLeafLeft: { left: 2, transform: [{ rotate: '-35deg' }] },
  sproutLeafRight: { right: 2, transform: [{ rotate: '35deg' }] },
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
  badge: { ...gazetteType.meta, alignSelf: 'flex-start', borderWidth: StyleSheet.hairlineWidth, borderColor: newsprint.faded, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  service: { ...gazetteType.meta, textAlign: 'center' },
  actions: { gap: 10, marginTop: 10 },
});
