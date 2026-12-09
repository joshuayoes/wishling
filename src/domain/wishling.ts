/** What the user wants to start or stop doing, e.g. { intent: 'start', goal: 'walk 10,000 steps a day' }. */
export type WishIntent = 'start' | 'stop';

export type Wish = {
  intent: WishIntent;
  goal: string;
};

export type WishlingSpecies = 'pip';

/**
 * What a check-in records. 'manual' | 'photo' | 'steps' fulfil a start wish ('steps' check-ins are
 * created automatically when the daily step goal is met). 'slip' is the "I slipped" report that
 * violates a stop wish.
 */
export type CheckInSource = 'manual' | 'steps' | 'photo' | 'slip';

export type CheckIn = {
  /** Simulated epoch ms. */
  at: number;
  source: CheckInSource;
  stepCount?: number;
  note?: string;
  photoUri?: string;
};

/** Step total recorded for one local day: the evidence that makes a short day "violated", not "missing". */
export type DailyStepRecord = {
  /** Local midnight of the day. */
  dayStartMs: number;
  steps: number;
};

/** Kinds of yard play that earn a small health treat (see `src/domain/play.ts`). */
export type PlayKind = 'pet' | 'fetch' | 'apple' | 'swing';

/** The distinct kinds of play on one local day. */
export type PlayDayRecord = {
  /** Local midnight of the (simulated) day. */
  dayStartMs: number;
  kinds: Array<PlayKind>;
};

export type EulogySource = 'onDevice' | 'template';

/** The one pet. All health is derived from `checkIns` + `dailySteps` + the simulated clock; nothing decays in storage. */
export type Wishling = {
  id: string;
  name: string;
  wish: Wish;
  species: WishlingSpecies;
  /** Simulated epoch ms. */
  createdAt: number;
  checkIns: Array<CheckIn>;
  /** Per-day step totals (only days the step source reported). At most one record per day. */
  dailySteps: Array<DailyStepRecord>;
  /** Yard play per day (optional: pets saved before play counted have none). */
  playDays?: Array<PlayDayRecord>;
  /** Stamped once when death is first observed; never cleared. */
  diedAt: number | null;
  eulogy: string | null;
  eulogySource: EulogySource | null;
};

export type LifeState = 'thriving' | 'hungry' | 'starving' | 'dying' | 'dead';
export type LifeStage = 'egg' | 'baby' | 'adult' | 'elder';

/** How one day went against the wish (Carter's "review evidence" step). */
export type DayOutcome = 'fulfilled' | 'violated' | 'missing';

/** Today so far: fulfilled (instant reward), violated (stop wish slipped), or still open. */
export type TodayStatus = 'fulfilled' | 'violated' | 'pending';

export type ClassifiedDay = {
  /** Local midnight of the day. */
  dayStartMs: number;
  outcome: DayOutcome;
  /** Recorded step total for the day, when there is one. */
  steps?: number;
};

export type WishlingVitals = {
  /** 0 = dead, 100 = full. Starts at 60; each day fulfilled +15 (cap 100), violated −20, missing ±0. */
  health: number;
  /** 100 − health, for anything that thinks in hunger (droop / desaturation). */
  hunger: number;
  /** Fractional days since the last fulfilled day ended (0 if today is fulfilled; since hatch if never). */
  daysSinceFed: number;
  lifeState: LifeState;
  stage: LifeStage;
  todayStatus: TodayStatus;
  /** Number of fulfilled days. */
  timesFed: number;
  /** Longest run of consecutive fulfilled days. */
  longestStreakDays: number;
  /** Fractional days alive (frozen at the moment of death). */
  ageDays: number;
};

/** Shape the renderer consumes (matches the 3D scene's PipCondition). */
export type SceneCondition = {
  /** 0..1 */
  hunger: number;
  isDead: boolean;
};
