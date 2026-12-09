import { type ReactNode, useEffect, useState } from 'react';
import { Animated, type LayoutChangeEvent, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { palette } from './ui';

type StatsSheetProps = {
  /** Always visible when collapsed. */
  peek: ReactNode;
  /** Revealed by pulling the sheet up (or tapping the handle). */
  details: ReactNode;
};

const SNAP_VELOCITY = 0.4;

/** Bottom sheet over the yard: a peek of the essentials, pull up for the rest. */
export function StatsSheet({ peek, details }: StatsSheetProps) {
  const insets = useSafeAreaInsets();
  const [sheetHeight, setSheetHeight] = useState(0);
  const [peekBottom, setPeekBottom] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [translateY] = useState(() => new Animated.Value(1000));

  const collapsedOffset = Math.max(0, sheetHeight - (peekBottom + insets.bottom));
  const snapTo = (nextExpanded: boolean) => {
    setExpanded(nextExpanded);
    Animated.spring(translateY, {
      toValue: nextExpanded ? 0 : collapsedOffset,
      useNativeDriver: true,
      friction: 9,
      overshootClamping: true,
    }).start();
  };

  // The sheet follows the finger from wherever it rests, then snaps open or closed.
  const restingOffset = expanded ? 0 : collapsedOffset;
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 6,
    onPanResponderMove: (_, gesture) => {
      translateY.setValue(Math.min(collapsedOffset, Math.max(0, restingOffset + gesture.dy)));
    },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.vy < -SNAP_VELOCITY) return snapTo(true);
      if (gesture.vy > SNAP_VELOCITY) return snapTo(false);
      snapTo(restingOffset + gesture.dy < collapsedOffset / 2);
    },
  });

  // Re-rest the sheet whenever its measured size changes (both layouts land in any order).
  useEffect(() => {
    translateY.setValue(expanded ? 0 : collapsedOffset);
  }, [translateY, expanded, collapsedOffset]);

  const onSheetLayout = (event: LayoutChangeEvent) => {
    setSheetHeight(event.nativeEvent.layout.height);
  };

  const onPeekLayout = (event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setPeekBottom(y + height);
  };

  const detailsOpacity = translateY.interpolate({
    inputRange: [0, Math.max(1, collapsedOffset)],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View
      style={[styles.sheet, { paddingBottom: insets.bottom + 10, transform: [{ translateY }] }]}
      onLayout={onSheetLayout}>
      <View {...panResponder.panHandlers}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse stats' : 'Expand stats'}
          onPress={() => snapTo(!expanded)}
          style={styles.handleHit}
          testID="sheet-handle">
          <View style={styles.handle} />
        </Pressable>
        <View onLayout={onPeekLayout} style={styles.section}>
          {peek}
        </View>
      </View>
      {/* Details fade in as the sheet rises, so nothing half-shows under the peek. */}
      <Animated.View
        style={[styles.section, { opacity: detailsOpacity }]}
        pointerEvents={expanded ? 'auto' : 'none'}>
        {details}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: palette.cream,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    shadowColor: '#3B2A1E',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
  },
  handleHit: { alignItems: 'center', paddingTop: 10, paddingBottom: 8 },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: palette.line },
  section: { gap: 12, paddingBottom: 12 },
});
