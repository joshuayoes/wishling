import { Platform, type TextStyle } from 'react-native';

/** The Backyard Gazette's one serif. */
export const NEWSPRINT_SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });

/** Warm newsprint in the app's browns (mockup A): cream paper, dark-brown ink, brown rules. */
export const newsprint = { paper: '#F7F0E1', ink: '#3A2418', faded: '#6B5646', rule: '#4A2C1A', box: '#D9CBB2' } as const;

/**
 * The Gazette uses one serif and three text styles: bold headings (masthead and headline),
 * regular body, and small faded meta for everything secondary.
 */
export const gazetteType = {
  heading: { fontFamily: NEWSPRINT_SERIF, fontWeight: '700', color: newsprint.ink, textAlign: 'center' },
  body: { fontFamily: NEWSPRINT_SERIF, fontSize: 17, lineHeight: 25, color: newsprint.ink },
  meta: { fontFamily: NEWSPRINT_SERIF, fontSize: 13, lineHeight: 18, color: newsprint.faded },
} satisfies Record<string, TextStyle>;
