# Resolution Tamagotchis — Technical Design

> Technical spec for the 4-hour live Expo challenge. Product spec is owned by Carter; items marked **(product — Carter to confirm)** are technical proposals that depend on product calls.

Each New Year's resolution is a pet. You feed it by checking in on the resolution. Neglect it and it dies, and the app holds a celebration of life with an on-device AI eulogy. The on-stage demo is **5 minutes, heavily scripted**.

---

## 1. Decisions

### 1.1 Runtime & conventions
- **Development build (`expo-dev-client`) running in the iOS Simulator.** That's where we develop and demo, and it's what we share with Carter. Android is not demoed.
  - Local: `LANG=en_US.UTF-8 npx expo run:ios`. Without the UTF-8 locale, CocoaPods fails with an encoding error on this machine.
  - EAS project: **`@web-dev-challenge-3/wishling`** (https://expo.dev/accounts/web-dev-challenge-3/projects/wishling). Bundle ID **`com.joshuayoes.wishling`**.
  - **Cloud checkpoints for Carter:** `eas build -p ios --profile preview-simulator` (a simulator build with the JS bundled, no Metro needed), then `eas simulator -p ios --build-id <id> --public-link`. Carter plays in a browser.
  - `development-simulator` is still there for a dev-client `.app` (Expo Orbit + `npx expo start`).
  - Physical iPhone is optional and only for feeling haptics. Signing uses Josh's **personal Apple team `S5R9FYJUW9`** (`ios.appleTeamId`). Never the Infinite Red team.
- **Simulator consequences:**
  - **Haptics can't be felt.** Every haptic beat also needs a visual cue (screen shake, flash, pulse).
  - **There's no camera.** The 📷 check-in uses `expo-image-picker`'s library picker on the simulator. Seed the library with `xcrun simctl addmedia booted <photos>`.
  - **The on-device eulogy runs only if the host Mac has Apple Intelligence enabled.** Otherwise the template fallback runs.
  - Local notifications work in the simulator.
- **Every native module is installed in step 1**, so the rest of the build is JS-only Fast Refresh, with no rebuilds on stage.
- On-device AI package: **`expo-ai` 0.3.0** (Expo's own, from the `expo/expo` repo; experimental private preview; pinned exactly). Use `generateAsync(prompt, { instructions, deadline })`. It needs iOS 26+ at runtime.
- TypeScript `strict`. Descriptive type names (no single-letter generics). `Array<Type>`, never `Type[]`.

### 1.2 Data model: store facts, derive everything
Health is never stored. A single pure function derives it from check-in history and the simulated clock.

```ts
type PetSpecies = "pip"; // more species only if time allows

type CheckIn = {
  at: number;          // simulated epoch ms
  note?: string;
  photoUri?: string;   // copied into documentDirectory
};

type ResolutionPet = {
  id: string;
  name: string;        // "Pip"
  resolution: string;  // "Go to the gym 3x a week"
  species: PetSpecies;
  createdAt: number;   // simulated ms
  checkIns: Array<CheckIn>;
  diedAt: number | null;   // stamped once, never cleared
  eulogy: string | null;   // cached (pre-warmed) text
  eulogySource: "onDevice" | "template" | null;
};

type LifeState = "thriving" | "hungry" | "starving" | "dying" | "dead";
type LifeStage = "egg" | "baby" | "adult" | "elder";

type PetVitals = {
  hunger: number;          // 0–100, continuous, drives droop/desaturation
  daysSinceFed: number;
  lifeState: LifeState;
  stage: LifeStage;
  timesFed: number;
  longestStreakDays: number;
};

function derivePetVitals(pet: ResolutionPet, simulatedNow: number): PetVitals;
```

- **A feeding is one check-in per simulated day.** More taps that day count as interactions (petting), not feedings. Check-ins are binary, with no quantities.
- **Death is permanent.** The first time `lifeState === "dead"` is derived, `diedAt` is stamped. After that, derivation short-circuits to dead, and later check-ins are ignored.

### 1.3 Simulated time & decay
- One global `simulatedNow = Date.now() + skipOffsetMs`, kept in a Zustand store.
- **TimeSkipPill**, pinned on every screen: **+1 day**, **+1 week**, **▶︎ fast-forward** (1 real s = 6 simulated h), and **Reset** (zeroes the offset and reseeds).
- **Fast-forward auto-pauses when any pet enters "dying"**, so the moment of death is always deliberate.

| Days unfed | `lifeState` | Visual |
|---|---|---|
| 0–1 | thriving | bouncy, happy pose |
| 2–3 | hungry | slower, "!" bubble, HUD bar yellow |
| 4–6 | starving | droop + greying, HUD orange |
| 7–9 | dying | sick pose, heavy desaturation, heartbeat haptic |
| ≥ 10 | dead | death watcher → funeral |

Life stage comes from age: egg → baby at 1 day, adult at 14 days, elder at 60 days.

### 1.4 Screens & navigation (Expo Router, one Stack)
```
app/
  _layout.tsx        Stack + TimeSkipPill overlay + DeathWatcher + notification handler
  index.tsx          Horizontal pager: one yard (scene) per living pet; last page = Memorial Garden (tombstones)
  pet/[id].tsx       The pet's diorama scene, HUD, FEED (+📷), petting gestures, history
  hatch.tsx          modal: resolution → name → egg hatches (also reached from "Try again")
  funeral/[id].tsx   fullScreenModal: celebration of life
```
- **DeathWatcher** (root layout) pushes `/funeral/[id]` from any screen when a pet newly derives as dead.
- **Seed data:** the app opens with pets already alive at different health levels, including one seeded with 2–3 bundled check-in photos. The demo never starts from an empty state.
- **Persistence:** Zustand `persist` → `expo-sqlite/kv-store`.

### 1.5 Visuals: layered diorama
These are based on the scene mockups (Welcome Home, Ball Chase, Berry Patch, Tire Swing, Puddle Hop, Porch Nap). Each scene is a **background plate with no pet baked in**, plus **the pet as a separate PNG layer**, plus a few animated props. No 3D.

```ts
type SceneId = "welcomeHome" | "ballChase" | "berryPatch" | "tireSwing" | "puddleHop" | "porchNap";
type PetPose = "idle" | "active" | "eating" | "sleeping" | "sick" | "dead";

type AnimatedProp = {
  source: ImageSourcePropType;
  anchor: { x: number; y: number; scale: number };
  motion: "bounce" | "pendulum" | "ripple" | "none";
};

type SceneDefinition = {
  id: SceneId;
  background: ImageSourcePropType;
  petAnchor: { x: number; y: number; scale: number }; // fractions of screen
  petPose: PetPose;
  props: Array<AnimatedProp>;
  ambient?: "sunny" | "rain" | "dusk";
};
```

The current scene is **derived**:

| Trigger | Scene |
|---|---|
| default / thriving | Welcome Home |
| just fed | Berry Patch (~3 s), then back |
| petting / play gesture | Ball Chase or Tire Swing (alternating) |
| hungry / starving, or the scripted rain beat | Puddle Hop (rain) |
| simulated night, or dying | Porch Nap, dimmed and desaturated as it fades |

- Decay is **continuous**: grey overlay or color matrix, droop (`translateY` / `scaleY`), and slower idle motion, all interpolated from `hunger`. Poses swap only on `lifeState` changes.
- A soft ellipse **contact shadow is drawn in code** under the pet, so it sits convincingly in any plate.
- **Prototype Welcome Home first**, as one plate and one pose, to validate compositing before generating the other plates.
- Emoji fallback in `PetSprite` (🐣 😊 😟 🤢 🪦) in case an asset path breaks.

**Assets (made before the demo):** 6 background plates with no pet, and Pip in 6 poses (idle, active, eating, sleeping, sick, dead), plus egg and ghost. That's about 14 PNGs, transparent where needed, in `assets/scenes/` and `assets/pets/`. The workflow is in §4.

### 1.6 Interactions
- **FEED (check-in):** `notificationAsync(Success)` haptic, then the Berry Patch scene.
- **📷 Proof-of-life check-in:** `expo-image-picker` in camera mode. The photo is copied with `expo-file-system` and stored on `CheckIn.photoUri`.
- **Petting:** tap or rub the pet → squish animation, `selectionAsync` haptic per stroke, floating hearts. It doesn't affect health.

### 1.7 Death & celebration of life (`funeral/[id].tsx`, ~30 s, fully scripted)
1. Fade to black, `Heavy` haptic, the heartbeat pattern stops.
2. Portrait (`dead` pose) with name and simulated dates.
3. Life stats count up: days lived, times fed, longest streak, last fed N days ago.
4. **Memories slideshow** of check-in photos.
5. Eulogy types out line by line, with a "✨ written on-device" badge when the AI path was used.
6. Ghost floats up and fades out.
7. **Rest in peace** → back to the pager, where the pet is now a tombstone. **Try again** → `hatch` prefilled with the same resolution.

Audio: `expo-audio`, with a short organ sting bundled in, played with `playsInSilentMode: true`. The sequence works without sound.

### 1.8 On-device AI: eulogy only
- **Engine:** Apple Foundation Models through **`expo-ai`** (chosen at scaffold; see §1.1). The call is `generateAsync(prompt, { instructions, deadline: 8000 })`, and the code checks availability before calling.
- **Prompt inputs:** name, resolution, days lived, times fed, longest streak, last check-in note. The ask: a 4-sentence eulogy, warm and funny, roasting gently.
- **Pre-warm:** generate when the pet enters **dying** and cache the result in `pet.eulogy`. The funeral never waits on the model.
- **Fallback:** `composeTemplateEulogy(pet)`, deterministic fill-in-the-blanks built from the same stats. It's used if the model is unavailable, errors, or takes more than 8 s.
- A **hidden dev menu** has a "force template eulogy" toggle.

### 1.9 Scripted demo: "Life Gets In The Way" (Tier 0)
Fired by a hidden trigger (long-press on the TimeSkipPill). It's data-driven:

```ts
type ScriptedBeat = {
  advanceDays: number;
  toast: string;                       // "Week 3: caught the flu 🤧"
  notification?: { title: string; body: string };
  ambient?: "sunny" | "rain" | "dusk";
  autoFeedPetIds: Array<string>;       // everyone except the victim keeps eating
};

const lifeGetsInTheWay: Array<ScriptedBeat>; // src/demo/lifeGetsInTheWay.ts
```

Only the chosen pet starves. It reaches "dying" (the eulogy pre-warms), then dies on cue. The result is identical on every rehearsal.

### 1.10 Notifications: in (local only)
`expo-notifications` fires a local notification on the scripted beats ("🥺 Pip misses you" → "Pip hasn't eaten in 6 days" → "Pip is fading…"). These are **foreground banners** via `setNotificationHandler({ shouldShowBanner: true, … })`, so they show on the mirrored screen. If permission is denied, an in-app toast shows the same text. Permission is granted during rehearsal, never on stage.

### 1.11 Widgets: out
A widget needs a separate iOS target, an App Group, and a rebuild, and it only shows if you leave the app mid-demo. It's listed as a post-hour-3 stretch, below Tier 1.

### 1.12 Audience: Tier 1 mourners (gated stretch) (product — Carter to confirm)
- Audience members scan a QR code (shown while the pet is dying), enter a first name, **light a candle 🕯**, and optionally leave one line of remembrance.
- Candles appear live on the funeral screen. The best lines float up under the eulogy.
- Mourners can't change the outcome, so the script can't break, and an empty room still works.
- **Stack:** Expo Router **web** page + **API route** on **EAS Hosting**, a small KV/DB for the candle list (API routes have no durable memory), and the phone polls every 2 s. Text is length-capped and run through a basic word filter.

### 1.13 Expo modules by feature
| Feature | Modules |
|---|---|
| Navigation, web, API routes | `expo-router`, EAS Hosting |
| Dev build | `expo-dev-client` |
| Persistence | `expo-sqlite` (`kv-store`) + `zustand` |
| Haptics | `expo-haptics` |
| Notifications | `expo-notifications` |
| Photo check-in | `expo-image-picker`, `expo-file-system`, `expo-image` |
| Funeral audio | `expo-audio` |
| Animation / gestures | `react-native-reanimated`, `react-native-gesture-handler` |
| Eulogy | Apple Foundation Models module (TBD at scaffold) |
| Tests | `jest-expo` |

---

## 2. Build order (one commit per step)

**Rule:** the demo works end to end by **2:00**. Everything after that adds wow on top and can be cut.

| # | Time | Commit | Done when |
|---|---|---|---|
| 0 | pre-stream | — Assets (Welcome Home plate + Pip poses first), Apple Intelligence enabled + model downloaded, signing, notification permission granted | assets in repo, device ready |
| 1 | 0:00–0:25 | `chore: scaffold expo app with router, strict TS, all native modules` (+ `git init`) | dev build launches on the phone |
| 2 | 0:25–0:50 | `feat: pet domain model, derived vitals, sim clock, seed data` | jest decay-threshold tests green |
| 3 | 0:50–1:20 | `feat: welcome home diorama, HUD, pet pager` | Pip on screen, HUD reflects hunger |
| 4 | 1:20–1:45 | `feat: feed check-in and time-skip controls` | can watch Pip wilt and revive |
| 5 | 1:45–2:00 | `feat: death watcher and funeral v1 with template eulogy` | **🎯 full demo loop works** |
| 6 | 2:00–2:25 | `feat: life-gets-in-the-way script and local notifications` | one long-press → scripted death |
| 7 | 2:25–2:50 | `feat: on-device eulogy with pre-warm and fallback` | ✨ badge shows on device |
| 8 | 2:50–3:10 | `feat: photo check-ins and funeral memories` | slideshow plays seeded + live photos |
| 9 | 3:10–3:30 | `feat: remaining scenes, petting, funeral audio, hatch` | |
| 10 | 3:30–4:00 | **code freeze**, rehearse the 5-min script twice | |

**Gates**
- Step 5 not done by **2:15** → cut steps 8 and 9.
- Tier 1 mourners start only if steps 6–8 are done by **2:50**. They replace step 9.
- Rehearsal at 3:30 is non-negotiable.

---

## 3. Five-minute demo script (draft)
1. **0:00:** Open on Pip's yard, thriving. Swipe through the other pets.
2. **0:40:** Feed Pip (haptic, Berry Patch). Pet it (hearts, Ball Chase). Take a 📷 proof-of-life check-in.
3. **1:30:** +1 week to show aging. Briefly fast-forward a pet to "hungry" and rescue it with a check-in.
4. **2:15:** "But then… life got in the way." Long-press: flu → deadline → rain (Puddle Hop), and notifications fire. *(Tier 1: QR code appears, audience joins as mourners.)*
5. **3:15:** Pip reaches dying, then Porch Nap fades, then it dies. The funeral takes over.
6. **3:30:** Celebration of life: stats, memories, on-device eulogy, candles, ghost ascends.
7. **4:30:** "Try again": hatch a new egg with the same resolution. End.

---

## 4. Pre-stream asset workflow
This reuses the Codex CLI workflow from prboard (`/Users/josh/Code/prboard/home/.scratch/brand/round2/image-brief.md`).

**Tool:** the `image-gen` skill script, which wraps `codex exec --enable image_generation` with `--image` refs:
```bash
python3 ~/.claude/skills/image-gen/scripts/generate.py \
  --ref assets/refs/mockup-welcome-home.png --ref assets/pets/pip-idle.png \
  --size "9:16" --out assets/scenes/welcome-home.png \
  --prompt "<STYLE PREAMBLE> Background plate only: the Welcome Home yard from the first reference, with NO character in it…"
```
- Each image takes about 60–140 s. Run them in parallel (one Bash call per image, 480 s timeout).
- Budget: about 14 images plus one re-roll pass per set.

**Consistency**
- One **shared style preamble** in every prompt, matching the mockups: soft low-poly / vinyl-toy diorama, warm daylight, chunky shapes, plus an **explicit hex palette** (Pip's peach body, leaf green, barn red, fence gold). Codex drifts off-palette otherwise.
- **Give every `--ref` a stated role** ("reference 1 = scene layout, reference 2 = character design").
- **Pip first:** generate `idle`, approve it, then generate the other 5 poses with `idle` as a ref. Alternatively, do all poses as **one sticker sheet** with wide gaps between them and cut them apart, which was more consistent than separate images in prboard.
- **Plates:** use the mockups as layout refs, and say explicitly "no character, no creature, empty yard". Also say "no text, no UI, no status bar", because the mockups include the HUD and status bar.
- Edits: pass the previous output as `--ref` and name exactly what stays identical and what changes.

**Post-processing** (small Bun or Node script in `scripts/assets/`)
- Codex returns real RGBA, but with **haze at alpha 1–15**. Zero out anything under alpha 16 before trimming, or the trim keeps the whole canvas.
- If something comes back on white, flood-fill the background to alpha from the edges.
- Strip any shadow Codex adds under the pet; we draw our own contact shadow in code.
- Trim, resize (pets ~512 px, plates 1170×2532 or 3× of the target), and check over the Welcome Home plate before generating the rest.

---

## 5. Open risks
| Risk | Impact | Mitigation |
|---|---|---|
| Simulator dev build fails at minute 0 (CocoaPods / Xcode) | Blocks everything | Rehearsal build done pre-stream; export `LANG=en_US.UTF-8`; keep a prebuilt EAS simulator `.app` |
| `expo-ai` is an experimental preview, or the host Mac lacks Apple Intelligence | No AI eulogy | Verify in step 1; template fallback is always built first (step 5); force-template toggle |
| Plates and pet don't composite convincingly (lighting, scale) | Scenes look pasted-on | Prototype Welcome Home first; code-drawn contact shadow; tune `petAnchor` per scene |
| Style drift across generated assets | Pet looks like different creatures | Single style preamble + reference image; one re-roll pass per set, then accept |
| Fast-forward overshoots and kills the wrong pet | Broken story | Auto-pause at dying; scripted sequence auto-feeds non-victims; Reset button |
| Stage audio not routed / silent switch | No organ sting | `playsInSilentMode`; sequence works silent; confirm with AV |
| Notification permission denied | Beat lost | Grant in rehearsal; in-app toast fallback |
| Tier 1: conference Wi-Fi, deploy, KV choice, abusive text | Audience moment fails | Hard gate at 2:50; pick KV pre-stream; length cap + word filter; funeral works with zero mourners |
| Animation polish rabbit-holes | Time sink | Timebox per step; idle bob before any wander behavior |

## 6. Open questions
- **(Product — Carter):** Tier 1 mourners mechanic; one species (Pip) vs. one species per resolution; final seed pet names and resolutions.
- **(Technical):** which Apple Foundation Models module to use (decided at step 1); KV store for Tier 1 if pursued.
