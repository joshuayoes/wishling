import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';

// Crop rectangles in pixels in the original 852 × 1846 illustration. The sky
// plate erases the baked-in shapes; at rest the layers reassemble the poster.
const layers = [
  { name: 'sky', asset: require('../../assets/images/welcome/sky.jpg'), x: 0, y: 240, w: 852, h: 480 },
  { name: 'title', asset: require('../../assets/images/welcome/title.png'), x: 58, y: 245, w: 738, h: 265 },
  { name: 'near-cloud', asset: require('../../assets/images/welcome/near-cloud.png'), x: 565, y: 525, w: 246, h: 120 },
  { name: 'far-cloud', asset: require('../../assets/images/welcome/far-cloud.png'), x: 235, y: 638, w: 130, h: 66 },
] as const;

export function WelcomeSky({ scale }: { scale: number }) {
  const [loaded, setLoaded] = useState(0);
  const ready = loaded === (1 << layers.length) - 1;
  const entrance = useSharedValue(0);
  const breeze = useSharedValue(0);

  useEffect(() => {
    if (!ready) return;
    entrance.set(withTiming(1, { duration: 1100, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
    breeze.set(withRepeat(withTiming(1, { duration: 6200, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => { cancelAnimation(entrance); cancelAnimation(breeze); };
  }, [ready, entrance, breeze]);

  const title = useAnimatedStyle(() => {
    const remaining = 1 - entrance.get();
    return { transform: [
      { translateY: 48 * scale * remaining }, { rotate: `${-3 * remaining}deg` },
      { scale: 1 - 0.09 * remaining },
    ] };
  });
  const near = useAnimatedStyle(() => ({
    transform: [{ translateX: -92 * scale * breeze.get() }, { translateY: 7 * scale * breeze.get() }],
  }));
  const far = useAnimatedStyle(() => ({
    transform: [{ translateX: 49 * scale * breeze.get() }, { translateY: -4 * scale * breeze.get() }],
  }));
  const motion = [undefined, title, near, far];

  // Keep the intact poster visible until *every* cutout is decoded. A failed
  // load simply leaves a static illustration; neither case gates Start.
  return (
    <View aria-hidden pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: ready ? 1 : 0 }]}>
      {layers.map(({ name, asset, x, y, w, h }, i) => (
        <Animated.View key={name} testID={`welcome-${name}`} style={[{
          position: 'absolute', left: x * scale, top: y * scale, width: w * scale, height: h * scale,
        }, motion[i]]}>
          <Image source={asset} contentFit="fill" style={StyleSheet.absoluteFill}
            onLoad={() => setLoaded(mask => mask | (1 << i))} />
        </Animated.View>
      ))}
    </View>
  );
}
