import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

type PlaceholderLink = { label: string; href: Href };

type PlaceholderScreenProps = {
  title: string;
  subtitle: string;
  links?: Array<PlaceholderLink>;
  children?: ReactNode;
};

/** Temporary scaffold screen; each route replaces it in its own build step. */
export function PlaceholderScreen({ title, subtitle, links = [], children }: PlaceholderScreenProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      {links.map((link) => (
        <Link key={link.label} href={link.href} style={styles.link}>
          {link.label}
        </Link>
      ))}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
    backgroundColor: '#FFF6EC',
  },
  title: { fontSize: 32, fontWeight: '700', color: '#3B2A1E' },
  subtitle: { fontSize: 16, color: '#7A6553', textAlign: 'center' },
  link: { fontSize: 18, color: '#C1553A', paddingVertical: 6 },
});
