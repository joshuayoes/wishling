import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type PipHudSnapshot } from '@/scene/entities/PipEntity';

interface PipHudProps {
  hud: PipHudSnapshot;
  hasRotated: boolean;
  onResetCamera: () => void;
}

/**
 * Stylized low-poly portrait of Pip rendered with crisp cross-platform RN primitives
 * inside the top-left HUD frame (matching the octagonal portrait badge in the reference).
 */
function PipPortrait() {
  return (
    <View style={styles.portraitOuter}>
      <View style={styles.portraitInner}>
        {/* Twin green leaf ears */}
        <View style={styles.earLeft} />
        <View style={styles.earRight} />
        {/* Peach round head */}
        <View style={styles.head}>
          <View style={styles.headHighlight} />
          {/* Cute eyes */}
          <View style={styles.eyesRow}>
            <View style={styles.eye} />
            <View style={styles.eye} />
          </View>
          {/* Rosy cheeks & smile */}
          <View style={styles.cheeksRow}>
            <View style={styles.cheek} />
            <View style={styles.smile} />
            <View style={styles.cheek} />
          </View>
        </View>
      </View>
    </View>
  );
}

/**
 * Green smiling mood badge icon sitting beside Pip's happiness bar.
 */
/** Mood colours: green when happy, amber when hungry, grey when fading or gone. */
function moodColors(happiness: number): { fill: string; border: string } {
  if (happiness >= 0.6) return { fill: '#76cc44', border: '#4c9628' };
  if (happiness >= 0.25) return { fill: '#e3b341', border: '#a97f1f' };
  return { fill: '#a3a8ad', border: '#6f757a' };
}

function SmileyBadge({ happiness }: { happiness: number }) {
  const colors = moodColors(happiness);
  return (
    <View style={[styles.smileyOuter, { backgroundColor: colors.fill, borderColor: colors.border }]}>
      <View style={styles.smileyEyes}>
        <View style={styles.smileyEye} />
        <View style={styles.smileyEye} />
      </View>
      <View style={styles.smileyMouth} />
    </View>
  );
}

export function PipHud({ hud, hasRotated, onResetCamera }: PipHudProps) {
  const insets = useSafeAreaInsets();
  const topOffset = Math.max(insets.top + 8, 16);
  const bottomOffset = Math.max(insets.bottom + 14, 22);
  const fillPercent = Math.round(Math.max(12, Math.min(100, hud.happiness * 100)));

  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      {/* Top-left Pip HUD card matching the cozy N64 reference badge */}
      <View pointerEvents="box-none" style={[styles.topRow, { paddingTop: topOffset }]}>
        <View style={styles.badgeContainer}>
          <PipPortrait />
          <View style={styles.badgeBody}>
            <View style={styles.nameRow}>
              <Text style={styles.nameText}>Pip</Text>
              <Text style={styles.activityText} numberOfLines={1}>
                {hud.statusLabel}
              </Text>
            </View>
            <View style={styles.meterRow}>
              <SmileyBadge happiness={hud.happiness} />
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${fillPercent}%` }]} />
                <View style={styles.barGloss} />
              </View>
            </View>
          </View>
        </View>

        {hasRotated ? (
          <Pressable
            onPress={onResetCamera}
            accessibilityRole="button"
            accessibilityLabel="Reset camera angle"
            style={({ pressed }) => [styles.resetButton, pressed && styles.resetButtonPressed]}>
            <Text style={styles.resetButtonText}>Reset View</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Bottom hint pill — fades away once the user orbits the scene */}
      {!hasRotated ? (
        <View pointerEvents="none" style={[styles.hintWrapper, { paddingBottom: bottomOffset }]}>
          <View style={styles.hintPill}>
            <Text style={styles.hintText}>Drag to rotate 360°  ·  Tap Pip to cheer</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const FONT_ROUNDED = Platform.select({
  ios: 'System',
  web: 'var(--font-rounded), "SF Pro Rounded", system-ui, sans-serif',
  default: 'sans-serif',
});

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'space-between',
    zIndex: 10,
  },
  topRow: {
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(246, 236, 220, 0.94)',
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: '#c9b498',
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 12,
    shadowColor: '#3a2a19',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.24,
    shadowRadius: 6,
    elevation: 5,
  },
  portraitOuter: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#b79779',
    borderWidth: 2.5,
    borderColor: '#e6d7c1',
    padding: 3,
    marginRight: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  portraitInner: {
    flex: 1,
    width: '100%',
    borderRadius: 10,
    backgroundColor: '#9b775b',
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    paddingBottom: 3,
  },
  earLeft: {
    position: 'absolute',
    top: 4,
    left: 6,
    width: 14,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#8ae074',
    borderWidth: 1,
    borderColor: '#56ad4c',
    transform: [{ rotate: '28deg' }],
  },
  earRight: {
    position: 'absolute',
    top: 4,
    right: 6,
    width: 14,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#8ae074',
    borderWidth: 1,
    borderColor: '#56ad4c',
    transform: [{ rotate: '-28deg' }],
  },
  head: {
    width: 31,
    height: 27,
    borderRadius: 14,
    backgroundColor: '#eba97c',
    borderWidth: 1.5,
    borderColor: '#c98256',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 3,
  },
  headHighlight: {
    position: 'absolute',
    top: 2,
    width: 18,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 224, 194, 0.55)',
  },
  eyesRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 2,
  },
  eye: {
    width: 4,
    height: 4.5,
    borderRadius: 2.5,
    backgroundColor: '#3a2419',
  },
  cheeksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  cheek: {
    width: 4.5,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#e27d6e',
  },
  smile: {
    width: 5,
    height: 3.5,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: '#c94c40',
  },
  badgeBody: {
    minWidth: 122,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameText: {
    fontFamily: FONT_ROUNDED,
    fontSize: 19,
    fontWeight: '800',
    color: '#4f3a2c',
    letterSpacing: -0.2,
  },
  activityText: {
    fontFamily: FONT_ROUNDED,
    fontSize: 10.5,
    fontWeight: '700',
    color: '#886e58',
    maxWidth: 96,
  },
  meterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smileyOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#76cc44',
    borderWidth: 2,
    borderColor: '#4c9628',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  smileyEyes: {
    flexDirection: 'row',
    gap: 4,
  },
  smileyEye: {
    width: 2.5,
    height: 2.5,
    borderRadius: 1.5,
    backgroundColor: '#254c13',
  },
  smileyMouth: {
    width: 8,
    height: 3.5,
    borderBottomLeftRadius: 5,
    borderBottomRightRadius: 5,
    backgroundColor: '#254c13',
  },
  barTrack: {
    flex: 1,
    minWidth: 88,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#c6b6a2',
    borderWidth: 1.5,
    borderColor: '#a6947e',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#78cc43',
    borderRadius: 5,
  },
  barGloss: {
    position: 'absolute',
    top: 1.5,
    left: 3,
    right: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  resetButton: {
    backgroundColor: 'rgba(246, 236, 220, 0.92)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#c9b498',
    paddingHorizontal: 11,
    paddingVertical: 7,
    shadowColor: '#3a2a19',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  resetButtonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.97 }],
  },
  resetButtonText: {
    fontFamily: FONT_ROUNDED,
    fontSize: 12.5,
    fontWeight: '800',
    color: '#5a4332',
  },
  hintWrapper: {
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  hintPill: {
    backgroundColor: 'rgba(54, 41, 28, 0.62)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(255, 246, 232, 0.28)',
  },
  hintText: {
    fontFamily: FONT_ROUNDED,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#fff8ec',
    letterSpacing: 0.1,
  },
});
