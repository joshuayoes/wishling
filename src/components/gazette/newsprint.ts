import { Platform, type TextStyle } from 'react-native';

/** The Backyard Gazette's paper and ink. Matches the funeral page. */
export const NEWSPRINT_SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });

export const newsprint = {
  paper: '#F3EDE0',
  ink: '#1F1B16',
  faded: '#6B6257',
  rule: '#2B2620',
  photo: '#E2D8C5',
  stone: '#9C978D',
  stoneEdge: '#6F6A61',
  stoneInk: '#3F3A33',
  stoneName: '#2E2A25',
  grass: '#8C946F',
  blade: '#76805A',
  leaf: '#7E8B67',
  stem: '#5E6E48',
} as const;

/** One serif, three text styles: bold headings, regular body, small faded meta. */
export const gazetteType = {
  heading: { fontFamily: NEWSPRINT_SERIF, fontWeight: '700', color: newsprint.ink, textAlign: 'center' },
  body: { fontFamily: NEWSPRINT_SERIF, fontSize: 17, lineHeight: 25, color: newsprint.ink },
  meta: { fontFamily: NEWSPRINT_SERIF, fontSize: 13, lineHeight: 18, color: newsprint.faded },
} satisfies Record<string, TextStyle>;
