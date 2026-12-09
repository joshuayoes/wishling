import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  Keyframe,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView, type SFSymbol } from 'expo-symbols';

import {
  colors,
  darken,
  DISPLAY_MAX_FONT_SCALE,
  MIN_TAP_SIZE,
  radii,
  shadows,
  spacing,
  type,
} from '@/theme';

/**
 * Back-compat palette (older screens and the stats sheet read these names).
 * New code should import `colors` from `@/theme`.
 */
export const palette = {
  cream: colors.cream,
  card: colors.surface,
  ink: colors.ink,
  muted: colors.inkMuted,
  line: colors.line,
  pill: colors.chip,
  pillInk: colors.chipInk,
  accent: colors.primary,
  accentSoft: colors.primarySoft,
  leaf: colors.leaf,
  amber: colors.amber,
  danger: colors.danger,
  grey: colors.grey,
  sky: colors.sky,
};

/** Headline face: Fredoka Bold (rounded, from the mockups). */
export const titleFont: TextStyle = { fontFamily: type.title.fontFamily };

const PRESS_SCALE = 0.97;
/** Press feedback: short and eased, no overshoot. */
const PRESS_TIMING = { duration: 120, easing: Easing.out(Easing.quad) };

const ENTER_DURATION_MS = 260;
const ENTER_RISE = 8;

/**
 * Quiet arrival for overlays on the yard: fade in while rising a few points, eased out with no
 * overshoot. Reduce Motion gets a plain fade.
 */
function useGentleEntering(delayMs = 0) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return FadeIn.duration(200).delay(delayMs);
  return new Keyframe({
    0: { opacity: 0, transform: [{ translateY: ENTER_RISE }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], easing: Easing.out(Easing.cubic) },
  })
    .duration(ENTER_DURATION_MS)
    .delay(delayMs);
}

/**
 * Pressable that squishes a little when held (Reanimated). Skips the squish when the user
 * has Reduce Motion on.
 */
export function Squishy({
  children,
  onPress,
  onLongPress,
  delayLongPress,
  disabled,
  style,
  containerStyle,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  hitSlop,
  testID,
}: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  delayLongPress?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Layout of the touch area itself (e.g. `flex: 1` in a row). */
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'radio' | 'text';
  accessibilityState?: { selected?: boolean; disabled?: boolean; checked?: boolean };
  hitSlop?: number;
  testID?: string;
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const pressTo = (value: number) => {
    if (reduceMotion) return;
    scale.set(withTiming(value, PRESS_TIMING));
  };
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled, ...accessibilityState }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={delayLongPress}
      onPressIn={() => pressTo(PRESS_SCALE)}
      onPressOut={() => pressTo(1)}
      hitSlop={hitSlop}
      style={containerStyle}
      testID={testID}>
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  /** `outline`: cream with a thin border and no depth edge, for the quieter of two choices. */
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Layout of the touch area, e.g. `flex: 1` when sharing a row. */
  containerStyle?: StyleProp<ViewStyle>;
  /** A little leaf tucked on the top-right corner (mockup A's "Continue"). Decorative. */
  sprig?: boolean;
  testID?: string;
};

/** Chunky pill button with a darker bottom edge, like a garden-gate sign. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  style,
  containerStyle,
  sprig = false,
  testID,
}: ButtonProps) {
  return (
    <Squishy
      disabled={disabled}
      onPress={onPress}
      containerStyle={containerStyle}
      testID={testID}
      accessibilityLabel={label}
      style={[
        styles.button,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'outline' && styles.outline,
        variant === 'ghost' && styles.ghost,
        disabled && styles.disabled,
        style,
      ]}>
      <Text
        maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE}
        style={[
          styles.buttonLabel,
          (variant === 'secondary' || variant === 'outline') && styles.buttonLabelSecondary,
          variant === 'ghost' && styles.buttonLabelGhost,
        ]}>
        {label}
      </Text>
      {sprig && !disabled && <Leaf size={18} color={colors.leaf} style={styles.buttonSprig} />}
    </Squishy>
  );
}

/** One soft leaf drawn from a square with two rounded corners. Decorative. */
export function Leaf({ size, color, style }: { size: number; color: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      pointerEvents="none"
      style={[
        {
          width: size,
          height: size,
          backgroundColor: color,
          borderTopLeftRadius: size,
          borderBottomRightRadius: size,
        },
        style,
      ]}
    />
  );
}

/** A two-leaf seedling: the app's "you're growing" mark. Decorative. */
export function Sprout({ size = 26, color = colors.primary }: { size?: number; color?: string }) {
  // Two leaves open into a V from the top of the stem; each leaf's pointed base sits on it.
  const leaf = size * 0.46;
  const stemWidth = Math.max(2.5, size * 0.12);
  const stemHeight = size * 0.46;
  const leafTop = size - stemHeight - leaf + stemWidth * 0.6;
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      {/* Right leaf: rounded top-left/bottom-right, so its points are bottom-left (base) and top-right (tip). */}
      <Leaf size={leaf} color={color} style={{ position: 'absolute', left: size / 2, top: leafTop }} />
      <Leaf
        size={leaf}
        color={color}
        style={{ position: 'absolute', left: size / 2 - leaf, top: leafTop, transform: [{ scaleX: -1 }] }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          left: (size - stemWidth) / 2,
          width: stemWidth,
          height: stemHeight,
          borderRadius: size,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/** A planted seed: steps not reached yet. Decorative. */
function Seed({ size = 22 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.82,
          height: size * 0.56,
          borderRadius: size,
          backgroundColor: colors.seed,
          transform: [{ rotate: '-18deg' }],
        }}>
        <View
          style={{ position: 'absolute', left: '22%', top: '20%', width: '34%', height: '22%', borderRadius: size, backgroundColor: colors.seedShine }}
        />
      </View>
    </View>
  );
}

/**
 * Setup progress as a little garden row: a sprout for each step reached, a seed for each to
 * come, joined by short soil dashes. Reads as "Step 2 of 3" to VoiceOver.
 */
export function StepSprouts({ step, total = 3 }: { step: number; total?: number }) {
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={`Step ${step} of ${total}`} style={styles.sprouts}>
      {Array.from({ length: total }, (_, index) => (
        <View key={index} style={styles.sproutSlot}>
          {index > 0 && <View style={styles.sproutDash} />}
          {index < step ? <Sprout size={26} /> : <Seed />}
        </View>
      ))}
    </View>
  );
}

/** "Wishling" over the top of the yard, white with a soft shadow so it holds on sky or grass. */
export function Wordmark({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" accessibilityRole="header" style={[styles.wordmarkWrap, style]}>
      <Text maxFontSizeMultiplier={1.15} style={styles.wordmark}>
        Wishling
      </Text>
      <View style={styles.wordmarkTwinkle} />
    </View>
  );
}

/** Small rounded chip, e.g. "1 of 3". */
export function Pill({ label, style }: { label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.pill, style]}>
      <Text maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE} style={styles.pillLabel}>
        {label}
      </Text>
    </View>
  );
}

/** Three little sparkle strokes, like the "!" marks around Pip in the mockups. Decorative. */
export function Sparkles({ color = colors.sparkle, style }: { color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.sparkles, style]}>
      <View style={[styles.sparkle, { backgroundColor: color, transform: [{ rotate: '-35deg' }], left: 0, top: 8 }]} />
      <View style={[styles.sparkle, { backgroundColor: color, height: 12, left: 9, top: 0 }]} />
      <View style={[styles.sparkle, { backgroundColor: color, transform: [{ rotate: '35deg' }], left: 18, top: 8 }]} />
    </View>
  );
}

/** Speech bubble with a soft rounded tail pointing down at the pet. Fades up gently. */
export function SpeechBubble({ text, style, dark = false }: { text: string; style?: StyleProp<ViewStyle>; dark?: boolean }) {
  const entering = useGentleEntering();
  return (
    <Animated.View
      entering={entering}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.bubbleWrap, style]}>
      <View style={[styles.bubble, dark && styles.bubbleDark]}>
        <Text maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE} style={[styles.bubbleLabel, dark && styles.bubbleLabelDark]}>
          {text}
        </Text>
      </View>
      <View style={[styles.bubbleTail, dark && styles.bubbleDark]} />
      {!dark && <Sparkles style={styles.bubbleSparkles} />}
      {!dark && <Sparkles style={styles.bubbleSparklesLeft} />}
    </Animated.View>
  );
}

/** Rounded name badge: "Clover / Trail Sprout". Fades up gently on arrival. */
export function NameBadge({ name, species, accentColor }: { name: string; species: string; accentColor: string }) {
  const entering = useGentleEntering(120);
  return (
    <Animated.View
      entering={entering}
      accessible
      accessibilityLabel={`${name}, ${species}`}
      style={[styles.badge, { borderColor: accentColor }]}>
      <Text maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE} style={styles.badgeName} numberOfLines={1}>
        {name}
      </Text>
      <Text maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE} style={[styles.badgeSpecies, { color: darken(accentColor, 0.25) }]}>
        {species}
      </Text>
    </Animated.View>
  );
}

/** Round icon button over the yard (camera toggle, skip a day). 44pt target. */
export function IconBubble({
  symbol,
  glyph,
  onPress,
  accessibilityLabel,
  testID,
}: {
  /** SF Symbol drawn in ink (iOS). */
  symbol: SFSymbol;
  /** Shown where SF Symbols aren't available. */
  glyph: string;
  onPress: () => void;
  accessibilityLabel: string;
  testID?: string;
}) {
  return (
    <Squishy onPress={onPress} accessibilityLabel={accessibilityLabel} testID={testID} style={styles.iconBubble}>
      <SymbolView
        name={symbol}
        size={21}
        weight="bold"
        tintColor={colors.ink}
        fallback={
          <Text style={styles.iconBubbleGlyph} maxFontSizeMultiplier={1}>
            {glyph}
          </Text>
        }
      />
    </Squishy>
  );
}

type SetupCardProps = {
  step: 1 | 2 | 3;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
};

/**
 * Cream bottom card for wish → connect → name, sitting over the live 3D yard
 * (the yard itself lives in setup/_layout so it never reloads between steps).
 */
export function SetupCard({ step, title, subtitle, children, footer }: SetupCardProps) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.cardHost} pointerEvents="box-none">
      <View style={[styles.card, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.xs }]}>
        {/* Cream skirt below the card: when the keyboard lifts the card, the keyboard's rounded
            top corners would otherwise show the 3D yard through them. */}
        <View style={styles.cardSkirt} pointerEvents="none" />
        <StepSprouts step={step} />
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={DISPLAY_MAX_FONT_SCALE}>
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        <View style={styles.body}>{children}</View>
        <View style={styles.footer}>{footer}</View>
      </View>
    </KeyboardAvoidingView>
  );
}

/** Shared text-field look for the resolution and name inputs. */
export const inputStyle: TextStyle = {
  backgroundColor: colors.surface,
  borderRadius: radii.control,
  borderWidth: 2,
  borderColor: colors.line,
  paddingHorizontal: spacing.lg,
  paddingVertical: 13,
  minHeight: 52,
  fontSize: 17,
  color: colors.ink,
};
export const inputFocusedStyle: TextStyle = { borderColor: colors.primary };
export const fieldLabelStyle: TextStyle = { ...type.label, color: colors.ink, marginTop: spacing.xs };

const styles = StyleSheet.create({
  cardHost: { flex: 1, justifyContent: 'flex-end' },
  card: {
    backgroundColor: colors.cream,
    borderTopLeftRadius: radii.card + 8,
    borderTopRightRadius: radii.card + 8,
    paddingHorizontal: spacing.xl,
    paddingTop: 20,
    ...shadows.card,
  },
  cardSkirt: { position: 'absolute', top: '100%', left: 0, right: 0, height: 600, backgroundColor: colors.cream },
  title: { ...type.title, color: colors.ink, textAlign: 'center' },
  subtitle: { ...type.subtitle, color: colors.inkSoft, textAlign: 'center', marginTop: 4 },
  sprouts: { flexDirection: 'row', alignSelf: 'center', alignItems: 'flex-end', marginBottom: 8, height: 28 },
  sproutSlot: { flexDirection: 'row', alignItems: 'flex-end' },
  sproutDash: { width: 18, height: 3, borderRadius: 2, backgroundColor: colors.line, marginHorizontal: 6, marginBottom: 8 },
  wordmarkWrap: { alignSelf: 'center', flexDirection: 'row' },
  wordmark: {
    ...type.wordmark,
    color: '#FFFFFF',
    textShadowColor: 'rgba(40, 28, 12, 0.55)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  wordmarkTwinkle: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF', marginLeft: 3, marginTop: 8, opacity: 0.9 },
  buttonSprig: { position: 'absolute', right: 18, top: -9, transform: [{ rotate: '8deg' }] },
  body: { marginTop: 18, gap: spacing.md },
  footer: { gap: spacing.xs, marginTop: 18 },
  pill: { backgroundColor: colors.chip, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 5 },
  pillLabel: { ...type.chip, color: colors.chipInk },
  button: {
    minHeight: 56,
    borderRadius: radii.pill,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.primary, borderBottomWidth: 4, borderBottomColor: colors.primaryDeep },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.line,
    borderBottomWidth: 4,
    borderBottomColor: colors.secondaryDeep,
  },
  outline: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.line },
  ghost: { backgroundColor: 'transparent', minHeight: MIN_TAP_SIZE },
  disabled: { opacity: 0.45 },
  buttonLabel: { ...type.button, color: '#FFFFFF' },
  buttonLabelSecondary: { color: colors.ink },
  buttonLabelGhost: { ...type.label, color: colors.ink, textDecorationLine: 'underline' },
  sparkles: { width: 22, height: 18 },
  sparkle: { position: 'absolute', width: 4, height: 10, borderRadius: 2 },
  bubbleWrap: { alignItems: 'center' },
  bubble: {
    backgroundColor: colors.bubble,
    borderRadius: radii.pill,
    paddingHorizontal: 20,
    paddingVertical: 11,
    ...shadows.soft,
  },
  bubbleDark: { backgroundColor: colors.ink },
  bubbleLabel: { ...type.bubble, color: colors.ink, textAlign: 'center' },
  bubbleLabelDark: { color: '#FFFFFF' },
  bubbleTail: {
    width: 16,
    height: 16,
    marginTop: -10,
    backgroundColor: colors.bubble,
    borderRadius: 4,
    transform: [{ rotate: '45deg' }],
  },
  bubbleSparkles: { position: 'absolute', right: -14, top: -12, transform: [{ rotate: '20deg' }] },
  bubbleSparklesLeft: { position: 'absolute', left: -14, top: -12, transform: [{ rotate: '-20deg' }, { scaleX: -1 }] },
  badge: {
    backgroundColor: colors.cream,
    borderRadius: radii.control,
    borderWidth: 2.5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    maxWidth: 230,
    ...shadows.soft,
  },
  badgeName: { ...type.badgeName, color: colors.ink },
  badgeSpecies: { ...type.badgeSub },
  iconBubble: {
    width: MIN_TAP_SIZE + 4,
    height: MIN_TAP_SIZE + 4,
    borderRadius: radii.pill,
    backgroundColor: colors.cream,
    borderWidth: 2,
    borderColor: colors.bubble,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.soft,
  },
  iconBubbleGlyph: { fontSize: 20 },
});
