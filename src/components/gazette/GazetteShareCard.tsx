import type { Ref } from 'react';
import { StyleSheet, Text, View, type HostInstance } from 'react-native';

import type { ObituaryFacts } from '@/domain/obituary';
import { shareCardExcerpt } from '@/domain/gazetteShare';
import { SHARE_IMAGE_HEIGHT, SHARE_IMAGE_WIDTH } from '@/services/gazetteShare';
import { colors } from '@/theme';

import { GravePhoto } from './GravePhoto';
import { gazetteType, newsprint } from './newsprint';

/** Laid out at 1/3 of the image size, so a 3× iPhone captures it pixel for pixel. */
export const SHARE_CARD_WIDTH = SHARE_IMAGE_WIDTH / 3;
export const SHARE_CARD_HEIGHT = SHARE_IMAGE_HEIGHT / 3;

const PAD = 20;
const PHOTO_WIDTH = 200;
/** The Gazette page's photo is about 350pt wide; the card's is drawn to match at this size. */
const PHOTO_SCALE = PHOTO_WIDTH / 350;

type GazetteShareCardProps = {
  facts: ObituaryFacts;
  headline: string;
  /** The obituary as printed; null while it's still being written (the card says so). */
  obituaryText: string | null;
  ref?: Ref<HostInstance>;
};

function formatEditionDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

/**
 * The Gazette as one social-ready image (1080×1350, 4:5), in the page's mockup-A look: masthead,
 * date rules, Obituaries ribbon, headline, the grave "photo", stat boxes, a few lines of the
 * obituary, and a Wishling footer. Fixed size, so its text ignores Dynamic Type; it's an image.
 */
export function GazetteShareCard({ facts, headline, obituaryText, ref }: GazetteShareCardProps) {
  const excerpt = obituaryText ? shareCardExcerpt(obituaryText, 3, 220) : 'Our reporters are still at the scene.';

  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      <Text allowFontScaling={false} style={styles.masthead} numberOfLines={1}>
        The Backyard Gazette
      </Text>
      <View style={styles.dateRow}>
        <View style={styles.dateRule} />
        <Text allowFontScaling={false} style={styles.dateline}>
          {formatEditionDate(facts.diedAt)}
        </Text>
        <View style={styles.dateRule} />
      </View>

      <View style={styles.ribbonRow}>
        <View style={styles.ribbon}>
          <Text allowFontScaling={false} style={styles.ribbonLabel}>
            Obituaries
          </Text>
        </View>
        <View style={styles.ribbonNotch} />
      </View>
      <Text allowFontScaling={false} style={styles.headline} numberOfLines={2}>
        {headline}
      </Text>

      <View style={styles.photo}>
        <GravePhoto name={facts.name} bornAt={facts.bornAt} diedAt={facts.diedAt} scale={PHOTO_SCALE} fixedText />
      </View>

      <View style={styles.stats}>
        <Stat value={facts.daysLived} label="Days lived" />
        <Stat value={facts.daysKept} label="Wish kept" />
        <Stat value={facts.bestStreakDays} label="Best streak" />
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

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text allowFontScaling={false} style={styles.statLabel}>
        {label}
      </Text>
      <Text allowFontScaling={false} style={styles.statValue}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    backgroundColor: newsprint.paper,
    paddingHorizontal: PAD,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 7,
  },
  masthead: { ...gazetteType.heading, fontSize: 28, lineHeight: 33 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -3 },
  dateRule: { flex: 1, height: 5, borderTopWidth: 1.2, borderBottomWidth: 1.2, borderColor: newsprint.rule },
  dateline: { ...gazetteType.meta, fontSize: 10.5, lineHeight: 13, color: newsprint.ink },
  ribbonRow: { flexDirection: 'row', alignSelf: 'flex-start', marginTop: 2 },
  ribbon: { backgroundColor: colors.primary, paddingLeft: 10, paddingRight: 6, paddingVertical: 2, justifyContent: 'center' },
  ribbonLabel: { ...gazetteType.body, fontSize: 12, lineHeight: 16, color: '#FFFFFF' },
  // A cream triangle bitten out of the ribbon's tail: zero-size box, two transparent borders.
  ribbonNotch: {
    width: 0,
    height: 0,
    borderTopWidth: 10,
    borderBottomWidth: 10,
    borderRightWidth: 8,
    borderTopColor: colors.primary,
    borderBottomColor: colors.primary,
    borderRightColor: 'transparent',
  },
  headline: { ...gazetteType.heading, fontSize: 19, lineHeight: 23, textAlign: 'left' },
  photo: { width: PHOTO_WIDTH, alignSelf: 'center' },
  stats: { flexDirection: 'row', gap: 7 },
  stat: { flex: 1, alignItems: 'center', borderWidth: 1, borderColor: newsprint.box, borderRadius: 9, paddingVertical: 3 },
  statLabel: { ...gazetteType.meta, fontSize: 9.5, lineHeight: 12, color: newsprint.ink },
  statValue: { ...gazetteType.heading, fontSize: 18, lineHeight: 22 },
  body: { ...gazetteType.body, fontSize: 12.5, lineHeight: 17, flex: 1 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: newsprint.rule, paddingTop: 6 },
  footerText: { ...gazetteType.meta, fontSize: 10, lineHeight: 13, textAlign: 'center' },
});
