import { useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { GardenWelcome } from '@/components/GardenWelcome';
import { useWelcomeStore } from '@/state/welcome';

/** How long the poster fades away after Start, so the yard behind it is revealed gently. */
const EXIT_FADE_MS = 450;

/**
 * Carter's garden welcome, shown once per app launch over whatever the router has already
 * opened underneath (setup, the yard or the grave). It's in-memory state on purpose:
 * coming back from the background or from Settings isn't a new launch.
 *
 * Routing runs behind it as usual, which also lets the 3D yard warm up while the poster shows.
 */
export function WelcomeGate() {
  const [opening, setOpening] = useState(false);
  // Shared so the demo-seed link can skip the poster too.
  const welcomed = useWelcomeStore((state) => state.welcomed);

  if (welcomed) return null;

  const enter = () => {
    setOpening(true);
    useWelcomeStore.getState().dismiss();
  };

  return (
    <Animated.View style={StyleSheet.absoluteFill} exiting={FadeOut.duration(EXIT_FADE_MS)}>
      {/* A failed poster never blocks the demo: skip straight to the app. */}
      <GardenWelcome opening={opening} onStart={enter} onUnavailable={enter} />
    </Animated.View>
  );
}
