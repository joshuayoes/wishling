import { StyleSheet, Text, View } from 'react-native';

import type { SceneCondition } from '@/domain/wishling';

export type PipStageProps = {
  condition: SceneCondition;
  cameraMode: 'yard' | 'pip';
};

/**
 * PLACEHOLDER renderer slot. The real Pip scene (3D or 2D diorama) replaces this file and
 * must keep these props. Here: a sky that greys out and a Pip emoji that fades with hunger.
 */
export function PipStage({ condition, cameraMode }: PipStageProps) {
  const hunger = Math.min(1, Math.max(0, condition.hunger));
  const sky = mixHex('#8EC9FF', '#8F979C', hunger);
  const grass = mixHex('#7CC46A', '#8A8F7E', hunger);
  const face = condition.isDead ? '🪦' : hunger >= 0.7 ? '😵' : hunger >= 0.4 ? '😟' : hunger >= 0.2 ? '🐥' : '🐣';

  return (
    <View style={[styles.stage, { backgroundColor: sky }]} accessibilityLabel={`Pip, hunger ${Math.round(hunger * 100)}%`}>
      <View style={[styles.grass, { backgroundColor: grass }]} />
      <Text
        style={[
          styles.pip,
          { fontSize: cameraMode === 'pip' ? 120 : 72, opacity: condition.isDead ? 1 : 1 - hunger * 0.5 },
          !condition.isDead && { transform: [{ rotate: `${hunger * 25}deg` }, { translateY: hunger * 12 }] },
        ]}>
        {face}
      </Text>
    </View>
  );
}

function mixHex(fromHex: string, toHex: string, amount: number): string {
  const parse = (hex: string) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
  const from = parse(fromHex);
  const to = parse(toHex);
  const mixed = from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

const styles = StyleSheet.create({
  stage: { flex: 1, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  grass: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '35%' },
  pip: { marginBottom: '18%' },
});
