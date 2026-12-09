import { type PlayLevel, type YardHapticKind, type YardInteractionState, type YardPlayKind } from './yardInteractionState';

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
  onPlay?: ((kind: YardPlayKind) => void) | undefined;
  yardState: YardInteractionState | undefined;
} = {
  playLevel: 'full',
  onHaptic: undefined,
  onPlay: undefined,
  yardState: undefined,
};

/** Don't send the same kind of play across the bridge more than once in this window. */
const PLAY_EVENT_MIN_GAP_MS = 1500;
const lastPlaySentAt = new Map<YardPlayKind, number>();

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

/** Footsteps fire every gait contact; cap what crosses the bridge so it isn't flooded. */
const FOOTSTEP_MIN_GAP_MS = 250;
let lastFootstepSentAt = 0;

export function yardHaptic(kind: YardHapticKind): void {
  if (kind === 'footstepLeft' || kind === 'footstepRight') {
    const now = Date.now();
    if (now - lastFootstepSentAt < FOOTSTEP_MIN_GAP_MS) return;
    lastFootstepSentAt = now;
  }
  yardBridge.onHaptic?.(kind);
}

/**
 * A moment of real play (a petting session, a thrown ball, an apple eaten, a swing ride). Only
 * full play counts: a starving Pip just wiggles, and that earns nothing. Native decides the
 * actual health treat (once per kind per day, capped), so repeats here are harmless.
 */
export function yardPlay(kind: YardPlayKind): void {
  if (!canPlayHard() || !yardBridge.onPlay) return;
  const now = Date.now();
  if (now - (lastPlaySentAt.get(kind) ?? 0) < PLAY_EVENT_MIN_GAP_MS) return;
  lastPlaySentAt.set(kind, now);
  yardBridge.onPlay(kind);
}

/** Whether a toy or Pip may be grabbed right now. */
export function canInteract(): boolean {
  return yardBridge.playLevel !== 'off';
}

/** Whether energetic play (swing rides, apple and ball chasing) is allowed. */
export function canPlayHard(): boolean {
  return yardBridge.playLevel === 'full';
}
