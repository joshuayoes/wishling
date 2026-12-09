import {
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
} from '@expo-google-fonts/fredoka';
import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Wishling's design tokens, taken from Carter's mockups (01 Resolution … 04 Backyard):
 * a cream garden card, forest-green actions, warm brown ink, and a chunky rounded face.
 *
 * Contrast (WCAG AA, checked against `cream` and `surface`):
 * - `ink` and `inkMuted` on cream: 12.9:1 and 6.0:1.
 * - White on `primary`: 6.2:1. `primaryDeep` is decoration only (button depth edge).
 * - The `status*Text` colours are for text; the plain `leaf`/`amber`/`danger` are for bars.
 */
export const colors = {
  cream: '#FBF4E6',
  surface: '#FFFCF5',
  bubble: '#FFFFFF',
  ink: '#4A2C1A',
  inkMuted: '#6E5848',
  /** Subtitles: warmer and darker than inkMuted, still clearly secondary. */
  inkSoft: '#5A3D2B',
  line: '#E4D7C0',
  chip: '#EDE3CB',
  chipInk: '#5C4A2E',
  primary: '#2F6B2C',
  primaryDeep: '#1F4A1D',
  primarySoft: '#E3EDD9',
  secondaryDeep: '#D8C9AC',
  leaf: '#5E9B4A',
  amber: '#D9A13B',
  danger: '#B5443A',
  grey: '#9AA0A6',
  sparkle: '#F2B33D',
  seed: '#A8683A',
  seedShine: '#C98F5E',
  /** Today-chip fills: missed/slipped (soft rose) and kept (soft leaf). Text on both stays `ink`. */
  chipMissed: '#F3D6D2',
  chipKept: '#DCEBCF',
  sky: '#7fb7ff',
  statusThrivingText: '#3D7A2E',
  statusHungryText: '#8F6210',
  statusStarvingText: '#A23B31',
  statusGoneText: '#636A70',
} as const;

/** Font family names registered by `useAppFonts`. Static cuts, so pick by family, not weight. */
export const fontFamilies = {
  displayMedium: 'Fredoka-Medium',
  displaySemiBold: 'Fredoka-SemiBold',
  displayBold: 'Fredoka-Bold',
} as const;

/** Map for `useFonts`: JS + font assets only, so no dev-client rebuild. */
export const appFontMap = {
  [fontFamilies.displayMedium]: Fredoka_500Medium,
  [fontFamilies.displaySemiBold]: Fredoka_600SemiBold,
  [fontFamilies.displayBold]: Fredoka_700Bold,
};

export const radii = {
  card: 32,
  control: 20,
  /** Choice cards and evidence rows: rounded, but square enough to read as cards, not pills. */
  choice: 18,
  tile: 14,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

/** Minimum tap target (Apple HIG). */
export const MIN_TAP_SIZE = 44;

/**
 * Type scale. Display styles (titles, buttons, chips, badge, bubbles) use Fredoka; body copy
 * stays on the system face for readability at small sizes and with Dynamic Type.
 */
export const type = {
  wordmark: { fontFamily: fontFamilies.displayBold, fontSize: 34, lineHeight: 40 } satisfies TextStyle,
  title: { fontFamily: fontFamilies.displayBold, fontSize: 34, lineHeight: 40 } satisfies TextStyle,
  subtitle: { fontFamily: fontFamilies.displayMedium, fontSize: 17, lineHeight: 22 } satisfies TextStyle,
  heading: { fontFamily: fontFamilies.displayBold, fontSize: 24, lineHeight: 30 } satisfies TextStyle,
  button: { fontFamily: fontFamilies.displaySemiBold, fontSize: 19, lineHeight: 24 } satisfies TextStyle,
  label: { fontFamily: fontFamilies.displaySemiBold, fontSize: 16, lineHeight: 21 } satisfies TextStyle,
  chip: { fontFamily: fontFamilies.displaySemiBold, fontSize: 14, lineHeight: 18 } satisfies TextStyle,
  badgeName: { fontFamily: fontFamilies.displayBold, fontSize: 19, lineHeight: 22 } satisfies TextStyle,
  badgeSub: { fontFamily: fontFamilies.displayMedium, fontSize: 12, lineHeight: 15 } satisfies TextStyle,
  bubble: { fontFamily: fontFamilies.displaySemiBold, fontSize: 17, lineHeight: 22 } satisfies TextStyle,
  stat: { fontFamily: fontFamilies.displayBold, fontSize: 22, lineHeight: 26 } satisfies TextStyle,
  body: { fontSize: 16, lineHeight: 22 } satisfies TextStyle,
  small: { fontSize: 13, lineHeight: 18 } satisfies TextStyle,
} as const;

/** Display text is capped so layouts survive the largest standard Dynamic Type size. */
export const DISPLAY_MAX_FONT_SCALE = 1.3;
export const BODY_MAX_FONT_SCALE = 1.6;

export const shadows = {
  soft: {
    shadowColor: '#3B2A1E',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  } satisfies ViewStyle,
  card: {
    shadowColor: '#3B2A1E',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -2 },
  } satisfies ViewStyle,
} as const;

/**
 * Darken a `#RRGGBB` colour toward black. Used so a pet's accent colour can label text on
 * cream at AA contrast (the raw accents are tuned for borders and sit near 4:1).
 */
export function darken(hex: string, amount: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 0xff) * (1 - amount));
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, '0')).join('')}`;
}
