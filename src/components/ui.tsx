import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Carter's garden palette (mockups 01–04). */
export const palette = {
  cream: '#FBF4E6',
  card: '#FFFCF5',
  ink: '#4A2C1A',
  muted: '#6E5848',
  line: '#E4D7C0',
  pill: '#EDE3CB',
  pillInk: '#5C4A2E',
  /** Primary action green. */
  accent: '#2F6B2C',
  accentSoft: '#E3EDD9',
  leaf: '#5E9B4A',
  amber: '#D9A13B',
  danger: '#B5443A',
  grey: '#9AA0A6',
  sky: '#7fb7ff',
};

/** Headline face: New York (the system serif) on iOS, bold. */
export const titleFont: TextStyle = {
  fontFamily: Platform.select({ ios: 'ui-serif', default: 'serif' }),
  fontWeight: '800',
};

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({ label, onPress, variant = 'primary', disabled = false, style, testID }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'ghost' && styles.ghost,
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.8 },
        style,
      ]}>
      <Text
        style={[
          styles.buttonLabel,
          variant === 'secondary' && styles.buttonLabelSecondary,
          variant === 'ghost' && styles.buttonLabelGhost,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Small rounded label, e.g. "1 of 3". */
export function Pill({ label, style }: { label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.pill, style]}>
      <Text style={styles.pillLabel}>{label}</Text>
    </View>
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
      <View style={[styles.card, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
        <Pill label={`${step} of 3`} style={styles.stepPill} />
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        <View style={styles.body}>{children}</View>
        <View style={styles.footer}>{footer}</View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  cardHost: { flex: 1, justifyContent: 'flex-end' },
  card: {
    backgroundColor: palette.cream,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 24,
    paddingTop: 22,
  },
  stepPill: { alignSelf: 'center', marginBottom: 10 },
  title: { ...titleFont, fontSize: 32, color: palette.ink, textAlign: 'center' },
  subtitle: { fontSize: 16, lineHeight: 22, color: palette.muted, textAlign: 'center', marginTop: 6 },
  body: { marginTop: 18, gap: 12 },
  footer: { gap: 6, marginTop: 18 },
  pill: { backgroundColor: palette.pill, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  pillLabel: { fontSize: 13, fontWeight: '700', color: palette.pillInk },
  button: { borderRadius: 16, paddingVertical: 15, paddingHorizontal: 20, alignItems: 'center' },
  primary: { backgroundColor: palette.accent },
  secondary: { backgroundColor: palette.card, borderWidth: 1.5, borderColor: palette.line },
  ghost: { backgroundColor: 'transparent', paddingVertical: 8 },
  buttonLabel: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  buttonLabelSecondary: { color: palette.ink },
  buttonLabelGhost: { color: palette.ink, fontSize: 15, textDecorationLine: 'underline' },
});
