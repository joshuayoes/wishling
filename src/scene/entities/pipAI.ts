import { yardHaptic, yardPlay } from '../yardBridge';
import type { YardInteractionState } from '../yardInteractionState';

export type PipActivity =
  | 'wandering'
  | 'idle'
  | 'watering'
  | 'happyHop'
  | 'petting'
  | 'goingToApple'
  | 'eatingApple'
  | 'goingToSwing'
  | 'swinging';

export interface PointOfInterest {
  id: string;
  label: string;
  x: number;
  z: number;
  faceX?: number;
  faceZ?: number;
  activity: 'watering' | 'idle';
}

export interface ObstacleCircle {
  x: number;
  z: number;
  radius: number;
}

export interface BeachBallState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotX: number;
  rotZ: number;
}

export interface PipRuntimeState {
  x: number;
  z: number;
  facing: number;
  targetX: number;
  targetZ: number;
  activity: PipActivity;
  stateTimer: number;
  walkPhase: number;
  hopTimer: number;
  poiFaceAngle: number | null;
  activePoiId: string | null;
  happiness: number;
  statusLabel: string;
  targetAppleId: number | null;
  isPetting: boolean;
  ballIsGrabbed?: boolean;
}

export const YARD_BOUNDS = {
  minX: -2.45,
  maxX: 1.48,
  minZ: 0.52,
  maxZ: 2.95,
} as const;

export const SPROUT_POS = { x: 0.56, z: 2.76 } as const;

export const YARD_OBSTACLES: Array<ObstacleCircle> = [
  // Apple tree trunk & base rock on left
  { x: -2.55, z: 0.75, radius: 0.92 },
  { x: -2.18, z: 1.38, radius: 0.56 },
  // Raised strawberry garden bed on right (approximated with 3 overlapping circles)
  { x: 2.38, z: 0.45, radius: 0.85 },
  { x: 2.38, z: 1.25, radius: 0.85 },
  { x: 2.38, z: 2.05, radius: 0.85 },
];

export const POINTS_OF_INTEREST: Array<PointOfInterest> = [
  {
    id: 'sprout',
    label: 'Watering sprout',
    x: -0.14,
    z: 2.18,
    faceX: SPROUT_POS.x,
    faceZ: SPROUT_POS.z,
    activity: 'watering',
  },
  {
    id: 'strawberries',
    label: 'Checking berries',
    x: 1.32,
    z: 1.28,
    faceX: 2.4,
    faceZ: 1.25,
    activity: 'watering',
  },
  {
    id: 'swing',
    label: 'Watching tire swing',
    x: -1.32,
    z: 1.72,
    faceX: -1.9,
    faceZ: 0.95,
    activity: 'idle',
  },
  {
    id: 'steps',
    label: 'By the porch',
    x: 0.2,
    z: 0.85,
    faceX: 0.4,
    faceZ: -1.2,
    activity: 'idle',
  },
  {
    id: 'gate',
    label: 'Peeking at gate',
    x: 0.88,
    z: 2.86,
    faceX: 1.35,
    faceZ: 4.1,
    activity: 'idle',
  },
  {
    id: 'flowers',
    label: 'Watering daisies',
    x: -1.52,
    z: 2.86,
    faceX: -2.15,
    faceZ: 2.9,
    activity: 'watering',
  },
];

export function createInitialBallState(): BeachBallState {
  return {
    x: 1.56,
    z: 2.15,
    vx: 0,
    vz: 0,
    rotX: 0.3,
    rotZ: -0.2,
  };
}

export function createInitialPipState(): PipRuntimeState {
  // Start in a 3/4 hero angle beside the sprout (homage to the reference scene!),
  // water briefly, then wander autonomously around the yard!
  const startX = -0.14;
  const startZ = 2.18;
  const faceAngle = Math.atan2(SPROUT_POS.x - startX, SPROUT_POS.z - startZ);
  return {
    x: startX,
    z: startZ,
    facing: faceAngle,
    targetX: startX,
    targetZ: startZ,
    activity: 'watering',
    stateTimer: 2.0,
    walkPhase: 0,
    hopTimer: 0,
    poiFaceAngle: faceAngle,
    activePoiId: 'sprout',
    happiness: 0.78,
    statusLabel: 'Watering sprout',
    targetAppleId: null,
    isPetting: false,
    ballIsGrabbed: false,
  };
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function isPointClear(x: number, z: number): boolean {
  if (
    x < YARD_BOUNDS.minX ||
    x > YARD_BOUNDS.maxX ||
    z < YARD_BOUNDS.minZ ||
    z > YARD_BOUNDS.maxZ
  ) {
    return false;
  }
  for (const obs of YARD_OBSTACLES) {
    const dx = x - obs.x;
    const dz = z - obs.z;
    if (dx * dx + dz * dz < obs.radius * obs.radius) {
      return false;
    }
  }
  // Keep a small gap around the sprout itself so Pip stands beside it, not on top of it
  const sdx = x - SPROUT_POS.x;
  const sdz = z - SPROUT_POS.z;
  if (sdx * sdx + sdz * sdz < 0.42 * 0.42) {
    return false;
  }
  return true;
}

function stepWalkToward(
  pip: PipRuntimeState,
  targetX: number,
  targetZ: number,
  safeDt: number,
  moveSpeed = 1.18,
  maxZ: number = YARD_BOUNDS.maxZ
): number {
  const dx = targetX - pip.x;
  const dz = targetZ - pip.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.0001) {
    return 0;
  }

  const desiredAngle = Math.atan2(dx, dz);
  const angleDiff = normalizeAngle(desiredAngle - pip.facing);
  pip.facing += angleDiff * Math.min(1, safeDt * 7.5);

  const step = Math.min(dist, moveSpeed * safeDt);
  let nx = pip.x + (dx / dist) * step;
  let nz = pip.z + (dz / dist) * step;

  // Soft obstacle push-out so Pip curves smoothly around tree, rock, and garden bed
  for (const obs of YARD_OBSTACLES) {
    const odx = nx - obs.x;
    const odz = nz - obs.z;
    const odist = Math.hypot(odx, odz);
    if (odist < obs.radius && odist > 0.0001) {
      nx = obs.x + (odx / odist) * obs.radius;
      nz = obs.z + (odz / odist) * obs.radius;
    }
  }

  // Soft keep-out around the sprout stem
  const sdx = nx - SPROUT_POS.x;
  const sdz = nz - SPROUT_POS.z;
  const sdist = Math.hypot(sdx, sdz);
  if (sdist < 0.44 && sdist > 0.0001) {
    nx = SPROUT_POS.x + (sdx / sdist) * 0.44;
    nz = SPROUT_POS.z + (sdz / sdist) * 0.44;
  }

  pip.x = Math.max(YARD_BOUNDS.minX, Math.min(YARD_BOUNDS.maxX, nx));
  pip.z = Math.max(YARD_BOUNDS.minZ, Math.min(maxZ, nz));
  pip.walkPhase += safeDt * 9.5;
  return Math.hypot(targetX - pip.x, targetZ - pip.z);
}

function releaseAppleIfEating(pip: PipRuntimeState, yard?: YardInteractionState): void {
  if (pip.activity === 'eatingApple' && pip.targetAppleId !== null && yard) {
    const apple = yard.apples.find((a) => a.id === pip.targetAppleId);
    if (apple && apple.status === 'beingEaten') {
      apple.status = 'ground';
      apple.eatProgress = 0;
    }
  }
  pip.targetAppleId = null;
}

function pickNextDestination(
  pip: PipRuntimeState,
  ball: BeachBallState,
  yard?: YardInteractionState
): void {
  // Open gate curiosity: 25% chance to walk right up to the open gate and peek out
  if (yard?.gate.isOpen && Math.random() < 0.25) {
    pip.targetX = 1.32;
    pip.targetZ = 3.15;
    pip.activePoiId = 'openGate';
    pip.poiFaceAngle = Math.atan2(0, 5.0 - 3.15);
    pip.activity = 'wandering';
    pip.statusLabel = 'Peeking out gate!';
    return;
  }

  const roll = Math.random();

  // 45% visit a named point of interest, 15% play near the beach ball, 40% free roam in the yard
  if (roll < 0.45) {
    const candidates = POINTS_OF_INTEREST.filter((p) => p.id !== pip.activePoiId);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    pip.targetX = chosen.x;
    pip.targetZ = chosen.z;
    pip.activePoiId = chosen.id;
    pip.poiFaceAngle =
      chosen.faceX !== undefined && chosen.faceZ !== undefined
        ? Math.atan2(chosen.faceX - chosen.x, chosen.faceZ - chosen.z)
        : null;
    pip.activity = 'wandering';
    pip.statusLabel = 'Exploring yard';
    return;
  }

  if (roll < 0.6) {
    // Walk toward the beach ball to nudge it playfully
    const angle = Math.atan2(pip.z - ball.z, pip.x - ball.x);
    const tx = Math.max(YARD_BOUNDS.minX, Math.min(YARD_BOUNDS.maxX, ball.x + Math.cos(angle) * 0.35));
    const tz = Math.max(YARD_BOUNDS.minZ, Math.min(YARD_BOUNDS.maxZ, ball.z + Math.sin(angle) * 0.35));
    if (isPointClear(tx, tz)) {
      pip.targetX = tx;
      pip.targetZ = tz;
      pip.activePoiId = 'ball';
      pip.poiFaceAngle = null;
      pip.activity = 'wandering';
      pip.statusLabel = 'Chasing ball';
      return;
    }
  }

  // Free random point in the sunny yard
  for (let attempt = 0; attempt < 18; attempt++) {
    const tx = YARD_BOUNDS.minX + Math.random() * (YARD_BOUNDS.maxX - YARD_BOUNDS.minX);
    const tz = YARD_BOUNDS.minZ + Math.random() * (YARD_BOUNDS.maxZ - YARD_BOUNDS.minZ);
    const distSq = (tx - pip.x) ** 2 + (tz - pip.z) ** 2;
    if (distSq > 1.1 && isPointClear(tx, tz)) {
      pip.targetX = tx;
      pip.targetZ = tz;
      pip.activePoiId = null;
      pip.poiFaceAngle = null;
      pip.activity = 'wandering';
      pip.statusLabel = 'Wandering';
      return;
    }
  }

  // Fallback to center lawn
  pip.targetX = -0.35;
  pip.targetZ = 1.95;
  pip.activePoiId = null;
  pip.poiFaceAngle = null;
  pip.activity = 'wandering';
  pip.statusLabel = 'Wandering';
}

export function triggerPipCheer(pip: PipRuntimeState): void {
  pip.activity = 'happyHop';
  pip.hopTimer = 1.1;
  pip.stateTimer = 1.1;
  pip.happiness = Math.min(1, pip.happiness + 0.08);
  pip.statusLabel = 'So happy!';
}

/**
 * Advances Pip's autonomous AI (petting, tire swing, apple eating, wandering)
 * & beach ball roll physics by dt seconds.
 */
export function stepPipAndBall(
  pip: PipRuntimeState,
  ball: BeachBallState,
  dt: number,
  yard?: YardInteractionState
): void {
  const safeDt = Math.min(dt, 0.05);
  const ballGrabbed = yard?.activeDrag.kind === 'ball';
  pip.ballIsGrabbed = ballGrabbed;

  // 1. Petting priority (unless Pip is currently swinging on the tire)
  if (yard?.petting.isPetting && pip.activity !== 'swinging') {
    if (pip.activity === 'eatingApple') {
      releaseAppleIfEating(pip, yard);
    } else if (pip.activity === 'goingToSwing') {
      yard.tireSwing.phase = 'idle';
    }
    pip.activity = 'petting';
    pip.isPetting = true;
    pip.statusLabel = 'Getting pets!';
    pip.happiness = Math.min(1, pip.happiness + safeDt * 0.08);
    yard.petting.strokeEnergy = Math.max(0, yard.petting.strokeEnergy - safeDt * 2.5);
  } else {
    if (pip.activity === 'petting') {
      pip.isPetting = false;
      pip.activity = 'happyHop';
      pip.hopTimer = 0.75;
      pip.stateTimer = 0.75;
      pip.statusLabel = 'So happy!';
      if (yard) {
        yard.petting.strokeEnergy = 0;
      }
    } else {
      pip.isPetting = false;
    }

    // 2. Tire swing ride request
    if (
      yard?.tireSwing.requestRide &&
      pip.activity !== 'goingToSwing' &&
      pip.activity !== 'swinging'
    ) {
      yard.tireSwing.requestRide = false;
      releaseAppleIfEating(pip, yard);
      yard.tireSwing.phase = 'approaching';
      pip.activity = 'goingToSwing';
      pip.targetX = -1.35;
      pip.targetZ = 1.62;
      pip.activePoiId = null;
      pip.poiFaceAngle = null;
      pip.stateTimer = 4.0;
      pip.statusLabel = 'Heading to swing!';
    }

    // 3. Dropped apples check (when not petting, swinging, goingToSwing, or eatingApple)
    if (
      yard &&
      pip.activity !== 'goingToSwing' &&
      pip.activity !== 'swinging' &&
      pip.activity !== 'eatingApple'
    ) {
      let nearestApple = null as YardInteractionState['apples'][number] | null;
      let nearestDistSq = Infinity;
      for (const apple of yard.apples) {
        if (apple.status === 'ground' && !apple.isGrabbed) {
          const dSq = (apple.x - pip.x) ** 2 + (apple.z - pip.z) ** 2;
          if (dSq < nearestDistSq) {
            nearestDistSq = dSq;
            nearestApple = apple;
          }
        }
      }
      if (
        nearestApple &&
        (pip.activity !== 'goingToApple' || pip.targetAppleId !== nearestApple.id)
      ) {
        pip.activity = 'goingToApple';
        pip.targetAppleId = nearestApple.id;
        pip.targetX = nearestApple.x;
        pip.targetZ = nearestApple.z;
        pip.activePoiId = null;
        pip.poiFaceAngle = null;
        pip.statusLabel = 'Ooh, an apple!';
      }
    }

    // 4. Activity state machine
    if (pip.activity === 'goingToSwing') {
      pip.stateTimer -= safeDt;
      const dist = stepWalkToward(pip, -1.35, 1.62, safeDt, 1.24);
      if (dist < 0.32 || pip.stateTimer <= 0) {
        pip.activity = 'swinging';
        pip.stateTimer = 5.2;
        pip.statusLabel = 'Swinging!';
        if (yard) {
          yard.tireSwing.phase = 'swinging';
          yard.tireSwing.rideTimer = 5.2;
          yard.tireSwing.pushImpulse = 1.0;
        }
      }
    } else if (pip.activity === 'swinging') {
      pip.stateTimer -= safeDt;
      pip.happiness = Math.min(1, pip.happiness + safeDt * 0.035);
      if (yard) {
        yard.tireSwing.rideTimer = Math.max(0, yard.tireSwing.rideTimer - safeDt);
        pip.x = yard.tireSwing.seatWorldX;
        pip.z = yard.tireSwing.seatWorldZ;
      }
      pip.facing = 0.25;
      if (pip.stateTimer <= 0) {
        pip.x = -1.25;
        pip.z = 1.85;
        if (yard) {
          yard.tireSwing.phase = 'idle';
          yard.tireSwing.rideTimer = 0;
        }
        pip.activity = 'happyHop';
        pip.hopTimer = 1.0;
        pip.stateTimer = 1.0;
        pip.happiness = Math.min(1, pip.happiness + 0.08);
        pip.statusLabel = 'Wheee!';
      }
    } else if (pip.activity === 'goingToApple') {
      const apple = yard?.apples.find((a) => a.id === pip.targetAppleId);
      if (!apple || apple.status !== 'ground' || apple.isGrabbed) {
        pip.targetAppleId = null;
        pickNextDestination(pip, ball, yard);
      } else {
        pip.targetX = apple.x;
        pip.targetZ = apple.z;
        const dist = stepWalkToward(pip, apple.x, apple.z, safeDt, 1.28);
        if (dist < 0.58) {
          pip.activity = 'eatingApple';
          apple.status = 'beingEaten';
          apple.eatProgress = 0;
          pip.stateTimer = 2.1;
          pip.statusLabel = 'Munching apple!';
          yardHaptic('pipEats');
          yardPlay('apple');
          pip.facing = Math.atan2(apple.x - pip.x, apple.z - pip.z);
        }
      }
    } else if (pip.activity === 'eatingApple') {
      const apple = yard?.apples.find((a) => a.id === pip.targetAppleId);
      if (!apple || apple.status !== 'beingEaten') {
        pip.targetAppleId = null;
        pickNextDestination(pip, ball, yard);
      } else {
        const targetFace = Math.atan2(apple.x - pip.x, apple.z - pip.z);
        pip.facing += normalizeAngle(targetFace - pip.facing) * Math.min(1, safeDt * 8);
        apple.eatProgress = Math.min(1, apple.eatProgress + safeDt / 2.0);
        pip.stateTimer -= safeDt;
        pip.happiness = Math.min(1, pip.happiness + safeDt * 0.09);
        if (apple.eatProgress >= 1) {
          apple.status = 'eaten';
          apple.regrowTimer = 12.0;
          pip.targetAppleId = null;
          pip.activity = 'happyHop';
          pip.hopTimer = 1.0;
          pip.stateTimer = 1.0;
          pip.statusLabel = 'Yummy!';
        }
      }
    } else if (pip.activity === 'happyHop') {
      pip.hopTimer -= safeDt;
      pip.stateTimer -= safeDt;
      if (pip.stateTimer <= 0) {
        pickNextDestination(pip, ball, yard);
      }
    } else if (pip.activity === 'watering' || pip.activity === 'idle') {
      pip.stateTimer -= safeDt;
      if (pip.poiFaceAngle !== null) {
        const diff = normalizeAngle(pip.poiFaceAngle - pip.facing);
        pip.facing += diff * Math.min(1, safeDt * 6);
      }
      if (pip.activity === 'watering') {
        pip.happiness = Math.min(1, pip.happiness + safeDt * 0.012);
      }
      if (pip.stateTimer <= 0) {
        pickNextDestination(pip, ball, yard);
      }
    } else {
      // Wandering toward (targetX, targetZ)
      const dx = pip.targetX - pip.x;
      const dz = pip.targetZ - pip.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.14) {
        // Arrived! Decide whether to water or idle briefly
        if (pip.activePoiId === 'openGate') {
          pip.activity = 'idle';
          pip.stateTimer = 2.0 + Math.random() * 1.4;
          pip.statusLabel = 'Peeking out gate!';
        } else {
          const poi = POINTS_OF_INTEREST.find((p) => p.id === pip.activePoiId);
          if (poi && poi.activity === 'watering') {
            pip.activity = 'watering';
            pip.stateTimer = 2.6 + Math.random() * 1.6;
            pip.statusLabel = poi.label;
          } else {
            pip.activity = 'idle';
            pip.stateTimer = 1.4 + Math.random() * 1.4;
            pip.statusLabel = poi ? poi.label : 'Resting';
          }
        }
      } else {
        const maxZ =
          yard?.gate.isOpen && pip.activePoiId === 'openGate' ? 3.22 : YARD_BOUNDS.maxZ;
        stepWalkToward(pip, pip.targetX, pip.targetZ, safeDt, 1.18, maxZ);
      }
    }
  }

  // 5. Beach ball interaction & physics (skipped while the user is dragging the ball)
  if (!ballGrabbed) {
    // Playful Pip <-> Beach Ball bump interaction (skip while Pip is up on the tire swing)
    if (pip.activity !== 'swinging') {
      const bdx = ball.x - pip.x;
      const bdz = ball.z - pip.z;
      const bdist = Math.hypot(bdx, bdz);
      const minSep = 0.72;
      if (bdist < minSep && bdist > 0.001) {
        const nx = bdx / bdist;
        const nz = bdz / bdist;
        ball.vx += nx * 1.45;
        ball.vz += nz * 1.45;
        ball.x = pip.x + nx * minSep;
        ball.z = pip.z + nz * minSep;
        pip.happiness = Math.min(1, pip.happiness + 0.03);
      }
    }

    // Integrate beach ball rolling with friction & yard boundary bounce
    const ballRadius = 0.34;
    ball.x += ball.vx * safeDt;
    ball.z += ball.vz * safeDt;
    ball.rotZ -= (ball.vx * safeDt) / ballRadius;
    ball.rotX += (ball.vz * safeDt) / ballRadius;

    const damping = Math.exp(-safeDt * 2.4);
    ball.vx *= damping;
    ball.vz *= damping;

    if (ball.x < -2.7) {
      ball.x = -2.7;
      ball.vx = Math.abs(ball.vx) * 0.65;
    } else if (ball.x > 1.72) {
      ball.x = 1.72;
      ball.vx = -Math.abs(ball.vx) * 0.65;
    }

    if (ball.z < 0.65) {
      ball.z = 0.65;
      ball.vz = Math.abs(ball.vz) * 0.65;
    } else if (ball.z > 3.42) {
      ball.z = 3.42;
      ball.vz = -Math.abs(ball.vz) * 0.65;
    }
  }
}
