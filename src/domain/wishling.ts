/** What the user wants to start or stop doing, e.g. { intent: 'start', goal: 'walk 10,000 steps a day' }. */
export type WishIntent = 'start' | 'stop';

export type Wish = {
  intent: WishIntent;
  goal: string;
};

export type WishlingSpecies = 'pip';

/** How a feeding happened. 'steps' check-ins are created automatically when the daily step goal is met. */
export type CheckInSource = 'manual' | 'steps' | 'photo';

export type CheckIn = {
  /** Simulated epoch ms. */
  at: number;
  source: CheckInSource;
  stepCount?: number;
  note?: string;
  photoUri?: string;
};

export type EulogySource = 'onDevice' | 'template';

/** The one pet. All health is derived from `checkIns` + the simulated clock; nothing decays in storage. */
export type Wishling = {
  id: string;
  name: string;
  wish: Wish;
  species: WishlingSpecies;
  /** Simulated epoch ms. */
  createdAt: number;
  checkIns: Array<CheckIn>;
  /** Stamped once when death is first observed; never cleared. */
  diedAt: number | null;
  eulogy: string | null;
  eulogySource: EulogySource | null;
};

export type LifeState = 'thriving' | 'hungry' | 'starving' | 'dying' | 'dead';
export type LifeStage = 'egg' | 'baby' | 'adult' | 'elder';

export type WishlingVitals = {
  /** 0 = just fed, 100 = the moment of death. Continuous, for droop / desaturation. */
  hunger: number;
  /** Fractional days since the last feeding (or since birth if never fed). */
  daysSinceFed: number;
  lifeState: LifeState;
  stage: LifeStage;
  /** Distinct simulated days with at least one check-in. */
  timesFed: number;
  /** Longest run of consecutive fed days. */
  longestStreakDays: number;
  /** Fractional days alive (frozen at diedAt once dead). */
  ageDays: number;
};

/** Shape the renderers consume (matches the 3D spike's PipCondition). */
export type SceneCondition = {
  /** 0..1 */
  hunger: number;
  isDead: boolean;
};
