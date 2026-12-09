import type { Ref } from 'react';
import { StyleSheet, Text, View, type HostInstance } from 'react-native';

import type { ObituaryFacts } from '@/domain/obituary';
import { shareCardExcerpt } from '@/domain/gazetteShare';
import { SHARE_IMAGE_HEIGHT, SHARE_IMAGE_WIDTH } from '@/services/gazetteShare';

import { gazetteType, newsprint, NEWSPRINT_SERIF } from './newsprint';

/** Laid out at 1/3 of the image size, so a 3× iPhone captures it pixel for pixel. */
export const SHARE_CARD_WIDTH = SHARE_IMAGE_WIDTH / 3;
export const SHARE_CARD_HEIGHT = SHARE_IMAGE_HEIGHT / 3;

type GazetteShareCardProps = {
  facts: ObituaryFacts;
  headline: string;
  /** The obituary as printed; null while it's still being written (the card says so). */
  obituaryText: string | null;
  ref?: Ref<HostInstance>;
};

function plural(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

function formatEditionDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

function formatStoneDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const GRASS_TILTS = [-14, 10, -6, 16, -10, 8, -16, 12, -4, 14, -12, 6];

/**
 * The Gazette as one social-ready image (1080×1350, 4:5): masthead, headline, the gravestone
 * "photo", the stats, a few lines of the obituary, and a Wishling footer. Fixed size, so its text
 * ignores Dynamic Type; it's an image, not UI.
 */
export function GazetteShareCard({ facts, headline, obituaryText, ref }: GazetteShareCardProps) {
  const excerpt = obituaryText ? shareCardExcerpt(obituaryText, 3, 230) : 'Our reporters are still at the scene.';

  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      <View style={styles.doubleRule} />
      <Text allowFontScaling={false} style={styles.masthead}>
        The Backyard Gazette
      </Text>
      <View style={styles.doubleRule} />
      <Text allowFontScaling={false} style={styles.dateline}>
        {formatEditionDate(facts.diedAt)} · Obituaries
      </Text>

      <Text allowFontScaling={false} style={styles.headline} numberOfLines={2}>
        {headline}
      </Text>

      <View style={styles.photo}>
        <View style={styles.stone}>
          <Text allowFontScaling={false} style={styles.stoneRip}>
            RIP
          </Text>
          <Text allowFontScaling={false} style={styles.stoneName} numberOfLines={1}>
            {facts.name}
          </Text>
          <Text allowFontScaling={false} style={styles.stoneDates}>
            {formatStoneDate(facts.bornAt)} –{'\n'}
            {formatStoneDate(facts.diedAt)}
          </Text>
        </View>
        <View style={styles.sprout}>
          <View style={[styles.sproutLeaf, styles.sproutLeafLeft]} />
          <View style={[styles.sproutLeaf, styles.sproutLeafRight]} />
          <View style={styles.sproutStem} />
        </View>
        <View style={styles.grass}>
          {GRASS_TILTS.map((tilt, index) => (
            <View key={index} style={[styles.blade, { transform: [{ rotate: `${tilt}deg` }] }]} />
          ))}
        </View>
      </View>

      <View style={styles.stats}>
        <Stat value={plural(facts.daysLived, 'day')} label="lived" />
        <Stat value={plural(facts.daysKept, 'day')} label="wish kept" />
        <Stat value={plural(facts.bestStreakDays, 'day')} label="best streak" />
      </View>

      <Text allowFontScaling={false} style={styles.body} numberOfLines={5}>
        {excerpt}
      </Text>

      <View style={styles.footer}>
        <Text allowFontScaling={false} style={styles.footerText} numberOfLines={1}>
          🌱 Wishling · hatched from “{facts.wishText}”
        </Text>
      </View>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text allowFontScaling={false} style={styles.statValue}>
        {value}
      </Text>
      <Text allowFontScaling={false} style={styles.statLabel}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    backgroundColor: newsprint.paper,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 7,
  },
  doubleRule: { borderTopWidth: 2.5, borderBottomWidth: 1, borderColor: newsprint.rule, height: 5 },
  masthead: { ...gazetteType.heading, fontSize: 25 },
  dateline: { ...gazetteType.meta, fontSize: 10.5, lineHeight: 13, textAlign: 'center' },
  headline: { ...gazetteType.heading, fontSize: 18, lineHeight: 22 },
  photo: {
    alignSelf: 'center',
    width: 170,
    height: 118,
    backgroundColor: newsprint.photo,
    borderWidth: 1,
    borderColor: newsprint.rule,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  stone: {
    width: 80,
    height: 92,
    marginBottom: -4,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    backgroundColor: newsprint.stone,
    borderWidth: 1.5,
    borderColor: newsprint.stoneEdge,
    alignItems: 'center',
    paddingTop: 14,
    paddingHorizontal: 6,
    gap: 2,
  },
  stoneRip: { fontFamily: NEWSPRINT_SERIF, fontSize: 15, fontWeight: '700', color: newsprint.stoneInk },
  stoneName: { fontFamily: NEWSPRINT_SERIF, fontSize: 11.5, fontWeight: '700', color: newsprint.stoneName, maxWidth: 70 },
  stoneDates: { fontFamily: NEWSPRINT_SERIF, fontSize: 7, lineHeight: 9, color: newsprint.stoneInk, textAlign: 'center' },
  sprout: { position: 'absolute', bottom: 12, left: 118, width: 18, height: 22, alignItems: 'center' },
  sproutStem: { position: 'absolute', bottom: 0, width: 2.5, height: 12, borderRadius: 2, backgroundColor: newsprint.stem },
  sproutLeaf: { position: 'absolute', top: 0, width: 8, height: 13, borderRadius: 6, backgroundColor: newsprint.leaf },
  sproutLeafLeft: { left: 1, transform: [{ rotate: '-35deg' }] },
  sproutLeafRight: { right: 1, transform: [{ rotate: '35deg' }] },
  grass: {
    width: '100%',
    height: 13,
    backgroundColor: newsprint.grass,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
  },
  blade: { width: 3, height: 9, marginTop: -6, borderRadius: 2, backgroundColor: newsprint.blade },
  stats: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: newsprint.rule,
    paddingVertical: 5,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { ...gazetteType.body, fontSize: 13, lineHeight: 17 },
  statLabel: { ...gazetteType.meta, fontSize: 10, lineHeight: 13 },
  body: { ...gazetteType.body, fontSize: 12.5, lineHeight: 17, flex: 1 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: newsprint.rule, paddingTop: 6 },
  footerText: { ...gazetteType.meta, fontSize: 10, lineHeight: 13, textAlign: 'center' },
});
