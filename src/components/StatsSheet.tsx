import { type ReactNode, useRef, useState } from 'react';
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
  const dragStartRef = useRef(0);

  const collapsedOffset = Math.max(0, sheetHeight - (peekBottom + insets.bottom + 10));
  const snapTo = (nextExpanded: boolean) => {
    setExpanded(nextExpanded);
    Animated.spring(translateY, {
      toValue: nextExpanded ? 0 : collapsedOffset,
      useNativeDriver: true,
      friction: 9,
    }).start();
  };

  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 6,
    onPanResponderGrant: () => {
      translateY.stopAnimation((value) => {
        dragStartRef.current = value;
      });
    },
    onPanResponderMove: (_, gesture) => {
      translateY.setValue(Math.min(collapsedOffset, Math.max(0, dragStartRef.current + gesture.dy)));
    },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.vy < -SNAP_VELOCITY) return snapTo(true);
      if (gesture.vy > SNAP_VELOCITY) return snapTo(false);
      snapTo(dragStartRef.current + gesture.dy < collapsedOffset / 2);
    },
  });

  const onSheetLayout = (event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    if (Math.abs(height - sheetHeight) < 1) return;
    setSheetHeight(height);
    translateY.setValue(expanded ? 0 : Math.max(0, height - (peekBottom + insets.bottom + 10)));
  };

  const onPeekLayout = (event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    const bottom = y + height;
    if (Math.abs(bottom - peekBottom) < 1) return;
    setPeekBottom(bottom);
    if (!expanded && sheetHeight > 0) translateY.setValue(Math.max(0, sheetHeight - (bottom + insets.bottom + 10)));
  };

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
      <View style={styles.section}>{details}</View>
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
