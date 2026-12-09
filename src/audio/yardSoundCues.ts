import type { YardHapticKind } from '@/scene/yardInteractionState';

export type YardSound =
  | 'pad-left' | 'pad-right' | 'coo' | 'swing'
  | 'apple-rustle' | 'apple-plop' | 'gate-open' | 'gate-close'
  | 'health-up' | 'health-down';

export type PlayYardSound = (sound: YardSound) => void;

export function footfallCue(previousPhase: number, phase: number, moved: boolean): YardSound | undefined {
  const step = Math.floor(phase / Math.PI);
  if (!moved || step <= Math.floor(previousPhase / Math.PI)) return;
  return step % 2 ? 'pad-left' : 'pad-right';
}

export function happinessCue(lastCueValue: number, value: number, sinceCueSeconds: number): YardSound | undefined {
  if (sinceCueSeconds < 1.5) return;
  const change = value - lastCueValue;
  if (change >= 0.05 - 1e-9) return 'health-up';
  if (change <= -0.05 + 1e-9) return 'health-down';
}

/**
 * Which sound a yard moment makes. Yard moments reach native as haptic kinds (the scene runs
 * in a WebView), so sounds ride the same bridge. Hatch beats and plain taps stay silent.
 */
export function soundForYardEvent(kind: YardHapticKind): YardSound | undefined {
  switch (kind) {
    case 'petTick':
      return 'coo';
    case 'swingPush':
      return 'swing';
    case 'appleDrop':
      return 'apple-plop';
    case 'pipEats':
      return 'health-up';
    default:
      return undefined;
  }
}
