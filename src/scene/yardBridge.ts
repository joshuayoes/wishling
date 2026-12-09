import { type PlayLevel, type YardHapticKind, type YardInteractionState } from './yardInteractionState';

/**
 * Scene-wide link between yard play and the app.
 *
 * The scene runs inside a WebView (Expo DOM component), where expo-haptics does nothing, so
 * haptics are forwarded to native through `onHaptic`. `playLevel` gates interactions by Pip's
 * mood and life phase. `PipBackyardScene` refreshes both on every render; there is only ever
 * one scene mounted, so a module-level object is enough.
 */
export const yardBridge: {
  playLevel: PlayLevel;
  onHaptic: ((kind: YardHapticKind) => void) | undefined;
  yardState: YardInteractionState | undefined;
} = {
  playLevel: 'full',
  onHaptic: undefined,
  yardState: undefined,
};

/**
 * True while a finger holds Pip or a toy. The camera's one-finger orbit checks this so dragging
 * the ball (or petting Pip) doesn't also spin the yard. r3f's mesh handlers run before the
 * container's DOM listener, so this is already set by the time the orbit handler sees the press.
 */
export function isToyDragActive(): boolean {
  return (yardBridge.yardState?.activeDrag.kind ?? 'none') !== 'none';
}

/** Called by the scene each frame with the latest haptic sink, yard state and play level. */
export function setYardBridge(next: typeof yardBridge): void {
  Object.assign(yardBridge, next);
}

export function yardHaptic(kind: YardHapticKind): void {
  yardBridge.onHaptic?.(kind);
}

/** Whether a toy or Pip may be grabbed right now. */
export function canInteract(): boolean {
  return yardBridge.playLevel !== 'off';
}

/** Whether energetic play (swing rides, apple and ball chasing) is allowed. */
export function canPlayHard(): boolean {
  return yardBridge.playLevel === 'full';
}
