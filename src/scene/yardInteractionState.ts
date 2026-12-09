export const TREE_WORLD_POS = { x: -2.5, y: 0, z: 0.72 } as const;
export const TIRE_SWING_PIVOT = {
  x: TREE_WORLD_POS.x + 0.88,
  y: 2.34,
  z: TREE_WORLD_POS.z + 0.36,
} as const;
export const TIRE_ROPE_LENGTH = 1.28;
export const APPLE_TAPS_TO_DROP = 3;
export const APPLE_RADIUS = 0.27;

export type AppleStatus = 'hanging' | 'falling' | 'ground' | 'beingEaten' | 'eaten';

export interface AppleItemState {
  id: number;
  treeLocalPos: readonly [number, number, number];
  /** World-space position of the apple */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  tapCount: number;
  shakeTimer: number;
  status: AppleStatus;
  eatProgress: number;
  regrowTimer: number;
  isGrabbed: boolean;
}

export type TireSwingPhase = 'idle' | 'approaching' | 'swinging' | 'dismounting';

export interface TireSwingState {
  requestRide: boolean;
  phase: TireSwingPhase;
  rideTimer: number;
  angleZ: number;
  angleX: number;
  angularVelZ: number;
  pushImpulse: number;
  /** Live world-space coordinates of the tire seat updated each frame */
  seatWorldX: number;
  seatWorldY: number;
  seatWorldZ: number;
  isGrabbed: boolean;
}

export interface GardenGateState {
  isOpen: boolean;
  currentAngle: number;
  latchOpen: number;
}

export interface PettingState {
  isPetting: boolean;
  strokeEnergy: number;
  heartTimer: number;
  lastHapticTime: number;
}

export type DragTarget =
  | { kind: 'none' }
  | { kind: 'pip' }
  | { kind: 'ball' }
  | { kind: 'apple'; id: number }
  | { kind: 'swing' };

export interface YardInteractionState {
  apples: Array<AppleItemState>;
  tireSwing: TireSwingState;
  gate: GardenGateState;
  petting: PettingState;
  activeDrag: DragTarget;
}

export const INITIAL_APPLE_LOCAL_POSITIONS: ReadonlyArray<readonly [number, number, number]> = [
  [-0.25, 2.84, 1.26],
  [0.44, 3.44, 1.38],
  [1.18, 2.64, 1.14],
];

export function createInitialYardInteractionState(): YardInteractionState {
  return {
    apples: INITIAL_APPLE_LOCAL_POSITIONS.map((localPos, id) => ({
      id,
      treeLocalPos: localPos,
      x: TREE_WORLD_POS.x + localPos[0],
      y: TREE_WORLD_POS.y + localPos[1],
      z: TREE_WORLD_POS.z + localPos[2],
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      tapCount: 0,
      shakeTimer: 0,
      status: 'hanging',
      eatProgress: 0,
      regrowTimer: 0,
      isGrabbed: false,
    })),
    tireSwing: {
      requestRide: false,
      phase: 'idle',
      rideTimer: 0,
      angleZ: 0,
      angleX: 0,
      angularVelZ: 0,
      pushImpulse: 0,
      seatWorldX: TIRE_SWING_PIVOT.x,
      seatWorldY: TIRE_SWING_PIVOT.y - TIRE_ROPE_LENGTH,
      seatWorldZ: TIRE_SWING_PIVOT.z,
      isGrabbed: false,
    },
    gate: {
      isOpen: false,
      currentAngle: 0,
      latchOpen: 0,
    },
    petting: {
      isPetting: false,
      strokeEnergy: 0,
      heartTimer: 0,
      lastHapticTime: 0,
    },
    activeDrag: { kind: 'none' },
  };
}

/** Haptic moments in the yard (play and the hatch). The scene runs inside a WebView, so these are sent to native. */
export type YardHapticKind =
  | 'petTick'
  | 'ballThrow'
  | 'swingPush'
  | 'appleDrop'
  | 'pipEats'
  | 'tap'
  | 'hatchTick'
  | 'hatchBurst'
  // Sound-only moments (no vibration): they ride the same bridge so native can play them.
  | 'footstepLeft'
  | 'footstepRight'
  | 'moodUp'
  | 'moodDown'
  | 'appleShake'
  | 'gateOpen'
  | 'gateClose';

/** Kinds of play that earn Pip a small health treat (mirrors `PlayKind` in the domain). */
export type YardPlayKind = 'pet' | 'fetch' | 'apple' | 'swing';

/**
 * How much Pip may play, from health and life phase. Only 'full' play earns the small health treat.
 * - 'off': setup (egg), memorial, or dead. No interactions at all.
 * - 'muted': starving or dying (sadness above 0.6, i.e. health 39 or less). Petting gives a weak wiggle; no swing, apples or ball-chasing.
 * - 'full': everything.
 */
export type PlayLevel = 'off' | 'muted' | 'full';

export const MUTED_PLAY_SADNESS = 0.6;

export function playLevelFor(
  phase: 'egg' | 'pet' | 'memorial' | undefined,
  condition: { hunger: number; isDead: boolean } | undefined
): PlayLevel {
  if (phase === 'egg' || phase === 'memorial') return 'off';
  if (!condition) return 'full';
  if (condition.isDead) return 'off';
  return condition.hunger > MUTED_PLAY_SADNESS ? 'muted' : 'full';
}
