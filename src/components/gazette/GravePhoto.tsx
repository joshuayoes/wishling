import { StyleSheet, Text, View } from 'react-native';

import { newsprint, NEWSPRINT_SERIF } from './newsprint';

type GravePhotoProps = {
  name: string;
  bornAt: number;
  diedAt: number;
  /** Multiplies every size in the drawing; the Gazette page uses 1, the share card less. */
  scale?: number;
  /** Text keeps its size regardless of Dynamic Type (for the fixed-size share image). */
  fixedText?: boolean;
};

const FLOWER_LEFTS = [18, 72, 236, 286];

function formatStoneDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * A newspaper "photo" of the grave (mockup A): sky, hills, lawn, flowers, the headstone and a
 * sprout, drawn in Views so it's instant (no 3D cold start). Fills its parent's width at 1.6:1.
 */
export function GravePhoto({ name, bornAt, diedAt, scale = 1, fixedText = false }: GravePhotoProps) {
  const s = (value: number) => value * scale;
  const scaling = { allowFontScaling: !fixedText };

  return (
    <View style={[styles.photo, { borderRadius: s(4) }]} accessibilityLabel={`Gravestone of ${name}`}>
      <View style={styles.sky} />
      <View style={[styles.hill, hill(s, -70, undefined, -110, 1.9, '#A3CC7E')]} />
      <View style={[styles.hill, hill(s, undefined, -90, -140, 2.1, '#8EBF66')]} />
      <View style={styles.lawn} />
      {FLOWER_LEFTS.map((left, index) => (
        <View
          key={left}
          style={[
            styles.flower,
            { left: `${left / 3.2}%`, bottom: s(10 + (index % 2) * 10), width: s(14), height: s(14), borderRadius: s(7) },
          ]}
        >
          <View style={[styles.flowerHeart, { width: s(5), height: s(5), borderRadius: s(3) }]} />
        </View>
      ))}
      <View
        style={[
          styles.stone,
          {
            width: s(118),
            height: s(136),
            marginBottom: s(14),
            borderTopLeftRadius: s(59),
            borderTopRightRadius: s(59),
            borderBottomLeftRadius: s(6),
            borderBottomRightRadius: s(6),
            borderWidth: s(2),
            paddingTop: s(24),
            paddingHorizontal: s(8),
            gap: s(3),
          },
        ]}
      >
        <Text {...scaling} style={[styles.stoneRip, { fontSize: s(20) }]}>
          RIP
        </Text>
        <Text {...scaling} style={[styles.stoneName, { fontSize: s(15), maxWidth: s(96) }]} numberOfLines={1} adjustsFontSizeToFit>
          {name}
        </Text>
        <Text {...scaling} style={[styles.stoneDates, { fontSize: s(9), lineHeight: s(12) }]}>
          {formatStoneDate(bornAt)} –{'\n'}
          {formatStoneDate(diedAt)}
        </Text>
      </View>
      <View style={[styles.sprout, { bottom: s(14), width: s(24), height: s(30) }]}>
        <View style={[styles.sproutLeaf, leaf(s), { left: s(2), transform: [{ rotate: '-35deg' }] }]} />
        <View style={[styles.sproutLeaf, leaf(s), { right: s(2), transform: [{ rotate: '35deg' }] }]} />
        <View style={[styles.sproutStem, { width: s(3), height: s(16), borderRadius: s(2) }]} />
      </View>
    </View>
  );
}

/** Hills are circles stretched wide, so their tops read as gentle curves. */
function hill(s: (v: number) => number, left: number | undefined, right: number | undefined, bottom: number, stretch: number, color: string) {
  return {
    width: s(260),
    height: s(260),
    borderRadius: s(130),
    left: left === undefined ? undefined : s(left),
    right: right === undefined ? undefined : s(right),
    bottom: s(bottom),
    transform: [{ scaleX: stretch }],
    backgroundColor: color,
  };
}

function leaf(s: (v: number) => number) {
  return { width: s(11), height: s(18), borderRadius: s(8) };
}

const styles = StyleSheet.create({
  photo: {
    width: '100%',
    aspectRatio: 1.6,
    borderWidth: 1,
    borderColor: newsprint.box,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    backgroundColor: '#BFE0F5',
  },
  sky: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#BFE0F5' },
  hill: { position: 'absolute' },
  lawn: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '34%', backgroundColor: '#78AE52' },
  flower: { position: 'absolute', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  flowerHeart: { backgroundColor: '#F2C14E' },
  stone: { backgroundColor: '#B9B3A9', borderColor: '#8B857B', alignItems: 'center' },
  stoneRip: { fontFamily: NEWSPRINT_SERIF, fontWeight: '700', color: '#3F3A33' },
  stoneName: { fontFamily: NEWSPRINT_SERIF, fontWeight: '700', color: '#2E2A25' },
  stoneDates: { fontFamily: NEWSPRINT_SERIF, color: '#3F3A33', textAlign: 'center' },
  sprout: { position: 'absolute', left: '62%', alignItems: 'center' },
  sproutStem: { position: 'absolute', bottom: 0, backgroundColor: '#3F7A2E' },
  sproutLeaf: { position: 'absolute', top: 0, backgroundColor: '#5E9B4A' },
});
