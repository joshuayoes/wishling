# Wishling architecture

**Bottom line:** a React Native app (Expo SDK 58, Expo Router) with a pure-TypeScript domain layer and a three.js backyard that runs inside an Expo DOM component (a web view). Health is never stored: it's replayed from what happened each day. Sensors, haptics and sound live on the native side and talk to the 3D scene over a small props bridge.

```
 ┌──────────────────────────── React Native (native side) ─────────────────────────────┐
 │                                                                                     │
 │  src/app (screens)  ──reads──▶  src/state (zustand stores) ──persist──▶ expo-sqlite │
 │        │                              │                                  kv-store   │
 │        │                              ▼                                             │
 │        │                       src/domain (pure TS: vitals, play, traits, steps…)   │
 │        │                                                                            │
 │        ├── hooks: live steps (accelerometer + pedometer), device tilt               │
 │        ├── services: haptics, sounds (src/audio), Gazette share, eulogy             │
 │        │                                                                            │
 │        ▼                                                                            │
 │   <PipStage> ── props in: phase, health, look, camera, tilt ─────────┐              │
 │        ▲                                                             │              │
 │        └──── callbacks out: onFps, onYardEvent (haptic + sound), ◀───┤              │
 │              onPlay (health treat)                                   │              │
 └──────────────────────────────────────────────────────────────────────┼──────────────┘
                                                                        ▼
            ┌────────────── 'use dom' web view (PipStageDom.tsx) ──────────────┐
            │  react-three-fiber scene (src/scene): sky, cottage, yard props,  │
            │  egg + hatch timeline, Pip (AI, look palette, mood), tombstone,  │
            │  camera rig (egg close-up ↔ yard, tilt offsets)                  │
            └──────────────────────────────────────────────────────────────────┘
```

---

## Screens and flow

Routes live in `src/app` (Expo Router, file-based).

```
launch ─▶ WelcomeGate (Carter's garden welcome, once per launch) ─▶ index
index ─▶ no pet?  ─▶ setup/wish ─▶ setup/connect ─▶ setup/name ─▶ hatch ─▶ pet/[id]
      └▶ has pet? ─▶ pet/[id]
pet/[id] ─▶ Pip dies ─▶ fall + pause ─▶ grave in the yard ─▶ "Read their story" ─▶ funeral/[id] (Gazette)
                                                          └▶ "Make a new wish"  ─▶ setup
```

- `setup/_layout.tsx` hosts **one** `PipStage` behind all setup cards, so the egg stays put as you move through wish → connect → name, and the camera stays on the egg close-up.
- `pet/[id].tsx` mounts its **own** `PipStage`. That second web view is the source of the brief flash after the hatch (see the build log's known issues).
- `demo-seed.tsx` is a dev-only route for seeding pets (see the README).

---

## State and persistence

`src/state/*.ts` are [zustand](https://zustand.docs.pmnd.rs/) stores. The pet and clock use the `persist` middleware with `expo-sqlite/kv-store` as storage; the others are in memory.

| Store | Key facts |
|---|---|
| `wishling.ts` | The one pet: wish, name, `createdAt`, check-ins (including slips), daily step records, play days, `diedAt`. Persisted as `wishling.pet.v1` with a migration. |
| `clock.ts` | `skipOffsetMs`: the demo time-skip. The app's "now" is real time plus this offset. |
| `setupDraft.ts` | The wish and name while you're in setup. |
| `welcome.ts` | Whether the welcome screen was shown this launch. |
| `deathBeat.ts` | In memory: keeps fallen Pip in the yard for a beat, then a soft dusk veil hides the swap to the headstone. |

**Store facts, derive everything.** Health, life state, streaks and "fed today" are computed by pure functions in `src/domain` from the stored facts and the simulated clock. Nothing derived is written to disk.

---

## The health ledger (`src/domain/vitals.ts`)

Each local day from hatching to now is replayed and judged:

| Rule | Value |
|---|---|
| Starting health | 60 |
| Maximum | 100 |
| Day **fulfilled** | +15 |
| Day **violated** | −20 |
| Day **missing** (no data at all) | 0 |

How a day is judged:

- **Start wishes** ("walk 10,000 steps"): fulfilled by a manual check-in or by reaching the 10,000-step goal (`DAILY_STEP_GOAL`). A finished day with steps recorded below the goal is violated; one with no step record is missing.
- **Stop wishes** ("stop doom-scrolling"): a slip report makes the day violated; otherwise the day is fulfilled once it's over.
- Today stays **pending** until it's decided (a start wish fed, or a stop wish slipped).

Life states, by health: **thriving** ≥ 70, **hungry** ≥ 40, **starving** ≥ 20, **dying** ≥ 1, **dead** ≤ 0. Pip dies at the end of the day that takes health to 0, which stamps `diedAt`. `DeathWatcher` (a service component) notices and starts the death beat.

**Why the demo dies on skip 5:** each ⏩ skip fills the skipped day with a short scripted step count (see `src/domain/seed.ts`), which a step wish judges as violated. From 75 after the pantomimed walk: 55, 35, 15, then −5.

### Play treat (`src/domain/play.ts`)

Playing in the yard gives **+2 per distinct kind** (pet, fetch, apple, swing), **capped at +6 a day**. It's a lift for today only, never banked, so play can't prevent or delay death. A starving Pip (health below 40) won't play.

---

## Wish → species and look (`src/domain/traits.ts`)

The wish text is matched against word stems. The first rule that matches picks a **species title** and accent colour, for example:

| Stems (sample) | Species |
|---|---|
| walk, step, run, jog, hike | Trail Sprout |
| read, book, study | Bookworm Bud |
| water, hydrat | Dewdrop |
| sleep, bed, nap | Snooze Seedling |
| scroll, phone, screen, social | Unplugged Sprout |
| meditat, breath, journal | Calm Clover |
| smok, vap, alcohol, sugar | Steadfast Sprout |

Anything else is a **Wish Sprout**. `lookForWish` also derives a **look** (body hue, leaf colour, 0–3 freckles, size, head tilt) from a hash of the wish text, so two different wishes hatch visibly different Pips. The scene turns that look into colours in `src/scene/entities/pipLookPalette.ts`.

`src/domain/permissions.ts` reads the wish the same way to decide which permissions setup asks for: steps → Motion & Fitness; no location or camera unless the wish needs them.

---

## Live steps (`src/hooks/use-live-steps.ts`, `src/domain/stepDetector.ts`)

iOS's pedometer is accurate but only reports every few seconds, which feels dead on stage. So we fuse two sources:

1. **Accelerometer at ~50 Hz:** a step detector takes the magnitude of acceleration, removes gravity with a slow moving average, low-passes the rest, and counts peaks above an adaptive threshold (with a refractory gap and a shake cooldown). This ticks instantly on each footfall.
2. **Pedometer:** authoritative, but batched. When it reports, it corrects the total **upward** (`reconcileLiveSteps`).

Both count from when the yard session started, so walking always lands on the simulated "today" on screen, even after a time skip. Sensors only run while the yard is focused and the app is in the foreground. Steps are then written per day with `recordDailySteps`, which feeds the ledger.

---

## Tilt to look around (`src/hooks/use-device-tilt.ts`, `src/domain/tilt.ts`)

Carter's idea. `DeviceMotion` (no permission prompt on iOS) gives the phone's rotation. We take a baseline, apply a dead zone and smoothing, scale it, clamp it so the cottage stays in frame, and **quantise** it before it crosses into the web view, so a still phone sends nothing. The scene's camera rig adds the offset to its orbit.

---

## The native ↔ 3D bridge

The 3D scene runs in a web view, so it **can't call native modules directly** (no haptics, no audio). Everything goes through `PipStage` props:

- **In** (native → scene): phase (egg, hatching, pet, dead), health and mood, Pip's look, camera mode, tilt offset.
- **Out** (scene → native):
  - `onFps`: the first rendered frame, used to know the yard is ready.
  - `onYardEvent(kind)`: one event per interaction, for example `petTick`, `swingPush`, `appleShake`, `appleDrop`, `ballThrow`, `pipEats`, `footstepLeft`/`Right`, `moodUp`/`Down`. Native plays the matching **haptic** (`src/services/haptics.ts`) and **sound** (`src/audio`).
  - `onPlay(kind)`: asks the store to award today's play treat.

Events are throttled in `src/scene/yardBridge.ts` (footsteps at most about 4 a second) so the bridge isn't flooded.

### Sounds (`src/audio`)

Carter's 10 synthesised WAVs (regenerate with `node scripts/generate-yard-sounds.mjs`), played with `expo-audio`. `yardSoundCues.ts` maps events to sounds; footsteps play quietly. `useYardAudio` is only enabled while the pet is alive and not falling, so setup, the hatch, the death fall and the grave are silent. Playback respects the iPhone's silent switch.

---

## Death, the Gazette and sharing

1. Health hits 0 → `diedAt` is stamped → Pip topples over, a beat of silence → the **grave** appears in the yard with "Read their story" and "Make a new wish".
2. `funeral/[id].tsx` is the **Backyard Gazette**: facts from `src/domain/obituary.ts` (days lived, times fed, best streak), plus a eulogy from `src/services/eulogy.ts`. The eulogy is written on-device by Apple Foundation Models via `expo-ai` when available (iOS 26+, Apple Intelligence), with a funny template as the fallback.
3. **Share:** `GazetteShareCard` renders a 1080×1350 card off-screen; `react-native-view-shot` captures it as an image; RN's `Share.share` opens the iOS share sheet with the image plus an X-ready caption under 280 characters (`src/domain/gazetteShare.ts`). Clutter actions (Print, Add to Reading List and so on) are excluded so social apps lead.

---

## Testing

- `npm test` runs Jest over `src/domain`, the step detector, sound cues and the demo seed. The domain is pure, so tests pass in a fake "now" and check the ledger directly.
- Fixtures live in `src/domain/__fixtures__`.
- There are no UI or end-to-end tests. UI was verified by screenshots on local and cloud simulators and on a real iPhone.
