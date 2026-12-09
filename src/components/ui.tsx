import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const palette = {
  cream: '#FFF6EC',
  ink: '#3B2A1E',
  muted: '#7A6553',
  accent: '#C1553A',
  accentSoft: '#F3D9C8',
  leaf: '#5E9B4A',
  grey: '#9AA0A6',
  card: '#FFFFFF',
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
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.75 },
        style,
      ]}>
      <Text style={[styles.buttonLabel, variant !== 'primary' && styles.buttonLabelAlt]}>{label}</Text>
    </Pressable>
  );
}

type SetupScaffoldProps = {
  step: 1 | 2 | 3;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
};

/** Shared frame for wish → connect → name: progress dots, headline, body, pinned footer. */
export function SetupScaffold({ step, title, subtitle, children, footer }: SetupScaffoldProps) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.dots} accessibilityLabel={`Step ${step} of 3`}>
        {[1, 2, 3].map((dot) => (
          <View key={dot} style={[styles.dot, dot <= step && styles.dotActive]} />
        ))}
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <View style={styles.body}>{children}</View>
      <View style={styles.footer}>{footer}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.cream, paddingHorizontal: 24 },
  dots: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 16, marginBottom: 32 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.accentSoft },
  dotActive: { backgroundColor: palette.accent, width: 24 },
  title: { fontSize: 32, fontWeight: '800', color: palette.ink },
  subtitle: { fontSize: 17, lineHeight: 24, color: palette.muted, marginTop: 8 },
  body: { flex: 1, marginTop: 28, gap: 16 },
  footer: { gap: 10, paddingBottom: 12 },
  button: { borderRadius: 16, paddingVertical: 16, paddingHorizontal: 20, alignItems: 'center' },
  primary: { backgroundColor: palette.accent },
  secondary: { backgroundColor: palette.accentSoft },
  ghost: { backgroundColor: 'transparent' },
  buttonLabel: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  buttonLabelAlt: { color: palette.accent },
});
