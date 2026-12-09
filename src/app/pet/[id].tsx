import { useLocalSearchParams } from 'expo-router';

import { PlaceholderScreen } from '@/components/placeholder-screen';

// Diorama scene, HUD, FEED (+📷) and petting (build steps 3–4, 8–9).
export default function PetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlaceholderScreen title={`Pet: ${id}`} subtitle="Welcome Home diorama goes here" />;
}
