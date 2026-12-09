import { Link, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

// Celebration of life (build step 5, enriched in 7–8).
export default function FuneralScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>In loving memory of {id}</Text>
      <Text style={styles.subtitle}>Portrait, stats, memories, eulogy go here</Text>
      <Link href="/" dismissTo style={styles.link}>
        Rest in peace
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: '#0E0B10' },
  title: { fontSize: 28, fontWeight: '700', color: '#F4EDE4', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#A79C93', textAlign: 'center' },
  link: { fontSize: 18, color: '#E8C27A', paddingVertical: 6 },
});
